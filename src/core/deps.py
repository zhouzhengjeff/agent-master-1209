from fastapi import Depends
from fastapi.params import Query
from sqlalchemy import select, insert
from sqlalchemy.ext.asyncio import AsyncSession
from src.infra.database import get_db
from src.core.exceptions import BizException
from src.utils.jwt_utils import verify_jwt, oauth2_scheme
from src.modules.user.model import User, user_roles
from src.modules.role.model import role_permissions
from src.core.permissions_catalog import ALL_PERMISSION_CODES


# oauth2_scheme  是  fastapi 自带的功能，从 Authorization 头中提取 bearer 开头的 token
# 以后前端发送请求；
# GET xxx
# Authorization: Bearer <你的令牌>

# 根据 token 的用户id ，查询用户的详细信息（未来包含角色、权限等）
async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """从 JWT token 中解析当前登录用户，用于保护接口"""
    if not token:
        raise BizException(code=401, message="未登录或 token 已过期")

    try:
        print(f"前端传递的token: {token}")
        payload = verify_jwt(token)
        user_id = int(payload.get("sub"))
    except Exception as e:
        print(f"token 校验失败: {token} 异常信息: {e}")
        raise BizException(code=401, message="未登录或 token 已过期")

    user = await db.get(User, user_id)
    if not user:
        raise BizException(code=401, message="用户不存在")
    if not user.is_active:
        raise BizException(code=401, message="账号已被禁用")

    return user


async def get_user_permission_codes(db: AsyncSession, user: User) -> set[str]:
    """聚合用户的权限编码集合
    - 超管返回全目录
    - 普通用户：select user_roles.role_id -> select permissions.code (JOIN role_permissions)
    """
    if user.is_superuser:
        return set(ALL_PERMISSION_CODES)

    # 查询：用户的角色 -> 权限编码 (JOIN 通过 role_permissions)
    from src.modules.permission.model import Permission
    perm_codes = (await db.execute(
        select(Permission.code)
        .join(role_permissions, Permission.id == role_permissions.c.permission_id)
        .where(role_permissions.c.role_id.in_(
            select(user_roles.c.role_id).where(user_roles.c.user_id == user.id)
        ))
    )).scalars().all()

    return set(perm_codes)


def require_permissions(*codes: str):
    """权限校验依赖工厂
    用法：
        @router.delete("/{agent_id}", dependencies=[Depends(require_permissions("agent:delete"))])

    返回的 checker 是可直接用于 Depends 的异步函数
    """
    async def checker(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> User:
        user_perms = await get_user_permission_codes(db, user)
        if not set(codes) <= user_perms:
            raise BizException(code=403, message="无权限")
        return user
    checker._required_permissions = tuple(codes)
    return checker

# api/v1/users?page=1&page_size=10&keyword=张三
# select * from users where name like '%张三%' limit 20,10
class PageParams:
    """通用分页参数，通过 Depends 注入到接口中"""
    def __init__(
        self,
        page: int = Query(1, ge=1, description="页码，从1开始"),
        page_size: int = Query(10, ge=1, le=100, description="每页条数"),
        keyword: str | None = Query(None, description="搜索关键词"),
    ):
        self.page = page
        self.page_size = page_size
        self.keyword = keyword

    # 动态计算 offset 值，用于 SQL 查询中的 LIMIT 子句
    @property
    def offset(self) -> int:
        """计算 SQL OFFSET"""
        return (self.page - 1) * self.page_size