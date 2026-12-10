import argparse
import asyncio
from datetime import datetime
from sqlalchemy import func, select, insert as sa_insert, delete

from src.core.base_model import Base
from src.infra.database import AsyncSessionLocal, engine
from src.modules.user.model import User, user_roles
from src.modules.role.model import Role, role_permissions
from src.modules.permission.model import Permission
from src.modules.provider.model import ModelProvider
from src.modules.model.model import LLMModel
from src.modules.prompt.model import Prompt, PromptVersion
from src.modules.knowledge.model import KnowledgeBase, Document, Segment
from src.modules.tool.model import Tool
from src.modules.agent.model import Agent, AgentVersion
from src.utils.password_utils import hash_password

# 导入全部 ORM 模块，确保 Base.metadata 包含所有表
import src.modules.provider.model  # noqa: F401
import src.modules.model.model  # noqa: F401
import src.modules.prompt.model  # noqa: F401
import src.modules.knowledge.model  # noqa: F401
import src.modules.tool.model  # noqa: F401
import src.modules.agent.model  # noqa: F401

# 从权限目录导入权威口径
from src.core.permissions_catalog import PERMISSION_CATALOG, ALL_PERMISSION_CODES

# 3 个内置角色（code, name, description）
ROLE_DEFS = [
    ("admin", "管理员", "系统管理员,拥有全部权限"),
    ("operator", "运营人员", "日常业务操作人员"),
    ("viewer", "只读访客", "仅查看的只读账号"),
]

# 3 个演示账号 (username, password, email, is_superuser)
DEMO_ACCOUNTS = [
    ("admin", "123456", "admin@example.com", True),
    ("operator", "111111", "operator@example.com", False),
    ("viewer", "111111", "viewer@example.com", False),
]


def _role_permission_codes(role_code: str) -> set[str]:
    """返回角色对应的权限编码集合"""
    if role_code == "admin":
        return set(ALL_PERMISSION_CODES)

    # operator: 业务模块 read/create/update 全套 (6模块 x 3 = 18) + conversation:read + analytics:read = 20
    if role_code == "operator":
        business_modules = ("agent", "provider", "model", "prompt", "knowledge", "tool")
        ops = ("read", "create", "update")
        return {f"{m}:{o}" for m in business_modules for o in ops} | {"conversation:read", "analytics:read"}

    # viewer: 业务模块 read 8 条
    if role_code == "viewer":
        return {f"{m}:read" for m in ("agent", "provider", "model", "prompt", "knowledge", "tool", "conversation", "analytics")}

    return set()


async def _count(db, model) -> int:
    return (await db.execute(select(func.count()).select_from(model))).scalar() or 0


async def seed_auth(db, force: bool = False) -> None:
    """初始化用户/角色/权限
    - force=False (默认): users 表非空时整体跳过（幂等，既有库不受误伤）
    - force=True: 强制重建权限目录、3 内置角色的权限关联、3 演示账号；
      不删除其他用户、不删除业务演示数据。
    """
    # 非 force 模式下保持幂等：users 表非空则整体跳过
    if not force and await _count(db, User):
        return

    if force:
        # 1. 删除 3 内置角色的 role_permissions 关联
        builtin_role_codes = ("admin", "operator", "viewer")
        builtin_roles = (await db.execute(
            select(Role.id).where(Role.code.in_(builtin_role_codes))
        )).scalars().all()
        if builtin_roles:
            await db.execute(
                delete(role_permissions).where(role_permissions.c.role_id.in_(builtin_roles))
            )

        # 2. 删除不在新目录中的旧权限编码
        await db.execute(
            delete(Permission).where(Permission.code.notin_(ALL_PERMISSION_CODES))
        )

    # 3. UPSERT 51 条权限（逐条 insert，冲突则忽略——保留已有 id/name）
    for code, name, desc in PERMISSION_CATALOG:
        existing = (await db.execute(
            select(Permission).where(Permission.code == code)
        )).scalar_one_or_none()
        if not existing:
            db.add(Permission(code=code, name=name, description=desc))
    await db.flush()

    # 4. UPSERT 3 个角色，并重写 role_permissions
    role_id_map = {}
    for code, name, desc in ROLE_DEFS:
        role = (await db.execute(
            select(Role).where(Role.code == code)
        )).scalar_one_or_none()
        if not role:
            role = Role(code=code, name=name, description=desc)
            db.add(role)
            await db.flush()
        role_id_map[code] = role.id

    # 清空旧关联并重新插入
    for code, rid in role_id_map.items():
        perm_codes = _role_permission_codes(code)
        perm_rows = (await db.execute(
            select(Permission.id).where(Permission.code.in_(perm_codes))
        )).scalars().all()
        # 先删除该角色的旧关联
        await db.execute(
            delete(role_permissions).where(role_permissions.c.role_id == rid)
        )
        # 再插入新关联
        for pid in perm_rows:
            await db.execute(sa_insert(role_permissions).values(role_id=rid, permission_id=pid))

    # 5. UPSERT 3 个演示账号
    for username, password, email, is_superuser in DEMO_ACCOUNTS:
        user = (await db.execute(
            select(User).where(User.username == username)
        )).scalar_one_or_none()
        if not user:
            user = User(
                username=username,
                email=email,
                hashed_password=hash_password(password),
                is_superuser=is_superuser,
            )
            db.add(user)
            await db.flush()
        else:
            # 仅确保 admin 是超管且挂 admin 角色
            if username == "admin":
                user.is_superuser = True

        # 关联角色（admin→admin, operator→operator, viewer→viewer）
        role_code = username
        rid = role_id_map[role_code]
        existing_link = (await db.execute(
            select(user_roles).where(
                user_roles.c.user_id == user.id,
                user_roles.c.role_id == rid
            )
        )).first()
        if not existing_link:
            await db.execute(sa_insert(user_roles).values(user_id=user.id, role_id=rid))

    if force:
        print("[auth] force 重建完成: 权限 51, 角色权限 79, 演示账号 3")
    else:
        print(f"[auth] 创建用户 [{'admin/123456'}], 角色 3, 权限 51")


async def seed_providers_and_models(db) -> None:
    """初始化供应商与模型"""
    if await _count(db, ModelProvider):
        return
    providers: list[ModelProvider] = []
    for p in PROVIDER_DEFS:
        provider = ModelProvider(**p)
        db.add(provider)
        providers.append(provider)
    await db.flush()

    for name, model_id, pidx, caps, ctx, ip, op, is_def, desc in MODEL_DEFS:
        db.add(LLMModel(
            name=name, model_id=model_id, provider_id=providers[pidx].id,
            capabilities=caps, context_length=ctx, input_price=ip, output_price=op,
            currency="USD", is_default=is_def, description=desc,
        ))
    print(f"[model] 创建供应商 {len(providers)} 个, 模型 {len(MODEL_DEFS)} 个")


async def seed_prompts(db) -> None:
    """初始化 Prompt 及版本"""
    if await _count(db, Prompt):
        return
    for pd in PROMPT_DEFS:
        prompt = Prompt(
            name=pd["name"], description=pd["description"], category=pd["category"],
            tags=pd["tags"], content=pd["content"], variables=pd["variables"],
            version="v1.0", status=pd["status"], created_by="admin",
        )
        db.add(prompt)
        await db.flush()
        db.add(PromptVersion(
            prompt_id=prompt.id, version="v1.0", content=pd["content"],
            changelog="初始版本", is_current=True, published_by="admin",
            published_at=datetime.now(),
        ))
    print(f"[prompt] 创建 Prompt {len(PROMPT_DEFS)} 个")


async def seed_knowledge(db) -> None:
    """初始化知识库、文档、分段"""
    if await _count(db, KnowledgeBase):
        return
    now = datetime.now()
    for kd in KNOWLEDGE_DEFS:
        docs = kd.pop("documents")
        kb = KnowledgeBase(**kd, created_by="admin")
        db.add(kb)
        await db.flush()
        for dd in docs:
            segs = dd.pop("segments")
            doc = Document(
                knowledge_base_id=kb.id, **dd,
                minio_path=f"{kb.id}/{dd['file_name']}", uploaded_by="admin",
                processed_at=now,
            )
            db.add(doc)
            await db.flush()
            for i, content in enumerate(segs, 1):
                db.add(Segment(
                    knowledge_base_id=kb.id, document_id=doc.id,
                    position=i, content=content,
                    word_count=len(content), token_count=len(content) // 2,
                    hit_count=max(0, 10 - i * 3),
                ))
    print(f"[knowledge] 创建知识库 {len(KNOWLEDGE_DEFS)} 个")


async def seed_tools(db) -> None:
    """初始化工具"""
    if await _count(db, Tool):
        return
    for td in TOOL_DEFS:
        db.add(Tool(**td, created_by="admin"))
    print(f"[tool] 创建工具 {len(TOOL_DEFS)} 个")


async def seed_agents(db) -> None:
    """初始化 Agent 及版本"""
    if await _count(db, Agent):
        return
    models = (await db.execute(select(LLMModel))).scalars().all()
    model_ids = [m.id for m in models]
    now = datetime.now()
    for ad in AGENT_DEFS:
        midx = ad.pop("model_idx")
        model_id = model_ids[midx] if midx < len(model_ids) else None
        agent = Agent(
            **ad, model_id=model_id, created_by="admin",
        )
        db.add(agent)
        await db.flush()
        db.add(AgentVersion(
            agent_id=agent.id, version=ad["version"], config=ad["config"],
            changelog="初始发布版本", is_current=True, published_by="admin",
            published_at=now,
        ))
    print(f"[agent] 创建 Agent {len(AGENT_DEFS)} 个")


async def main(force_auth: bool = False) -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as db:
        await seed_auth(db, force=force_auth)
        # force 模式下不执行业务演示种子
        if not force_auth:
            await seed_providers_and_models(db)
            await seed_prompts(db)
            await seed_knowledge(db)
            await seed_tools(db)
            await seed_agents(db)
        await db.commit()

    # 统计汇总
    async with AsyncSessionLocal() as db:
        counts = {
            "用户": await _count(db, User),
            "供应商": await _count(db, ModelProvider),
            "模型": await _count(db, LLMModel),
            "Prompt": await _count(db, Prompt),
            "知识库": await _count(db, KnowledgeBase),
            "文档": await _count(db, Document),
            "分段": await _count(db, Segment),
            "工具": await _count(db, Tool),
            "Agent": await _count(db, Agent),
        }
    print("\n===== 数据统计 =====")
    for name, cnt in counts.items():
        print(f"  {name}: {cnt} 条")
    print("====================")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="辰光平台初始化数据脚本")
    parser.add_argument(
        "--force-auth",
        action="store_true",
        help="强制重建权限/角色/演示账号种子（既有库升级），不执行业务演示数据"
    )
    args = parser.parse_args()
    asyncio.run(main(force_auth=args.force_auth))