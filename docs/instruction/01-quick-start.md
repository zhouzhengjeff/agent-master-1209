# 01 快速开始

本篇介绍如何把平台跑起来，并在浏览器中打开使用界面。

## 1. 环境要求

| 依赖 | 版本要求 | 说明 |
|------|----------|------|
| Python | 3.10 及以上 | 后端运行环境 |
| Node.js | 18 及以上 | 前端构建与开发服务器 |
| MinIO | 可选 | 仅"知识库文档上传"功能需要（见第 4 节） |

数据库与缓存无需额外安装：平台本地开发使用 SQLite 文件数据库（项目根目录 `chenguang.db`）和内存版 Redis。

## 2. 一键启动（推荐）

在项目根目录双击运行 `start.bat`（或在 CMD 中执行）。脚本会依次完成 5 步：

1. **检查 Python 环境**：首次运行自动创建虚拟环境 `.venv`
2. **安装后端依赖**：首次运行自动执行 `pip install -r requirements.txt`
3. **准备数据库**：自动建表并写入演示数据（三个演示账号、演示供应商/模型/Prompt/知识库/工具/Agent）
4. **安装前端依赖**：首次运行自动执行 `npm install`
5. **启动服务**：分别在两个新命令行窗口中启动后端与前端，就绪后自动打开浏览器

启动完成后你会看到两个命令行窗口（"辰光Agent-后端 8080" 与 "辰光Agent-前端 5173"），以及浏览器打开的平台界面。

> 首次运行需要下载依赖，可能需要几分钟；再次运行时依赖已就绪，几秒即可启动。

## 3. 服务地址

| 地址 | 内容 |
|------|------|
| http://localhost:5173 | 平台使用界面（日常入口） |
| http://localhost:8080/docs | 后端 API 在线文档（Swagger，开发/联调用） |
| http://localhost:8080/health | 后端健康检查 |

**停止服务**：直接关闭对应的命令行窗口即可。

## 4. 知识库文档上传的前置条件（可选）

上传文档到知识库需要一个正在运行的 MinIO 对象存储服务（默认连接 `localhost:9000`，账号/密码 `minioadmin/minioadmin`）。如需要此功能，先启动 Docker 中的 MinIO：

```
docker compose -f docker/docker-compose.yaml up -d
```

未启动 MinIO 时平台其余功能不受影响，但后端启动窗口会提示 "minio 桶创建失败"，且知识库上传会失败。

## 5. 手动启动（进阶）

不使用 `start.bat` 时，可分别手动启动：

```
# 数据库初始化（首次或数据库损坏时）
python bootstrap_db.py
python init_data.py

# 后端
uvicorn src.main:app --port 8080 --reload

# 前端（另开终端）
cd app
npm run dev
```

## 6. 演示数据模式与真实数据模式

前端有一个模式开关，位于 `app/.env.local` 文件的 `VITE_USE_MOCK` 项：

- `VITE_USE_MOCK=false`（当前设置）：界面读写**真实后端**的数据，需要后端服务在 8080 端口运行
- `VITE_USE_MOCK=true`：界面使用内置演示数据，无需后端，适合快速浏览界面

修改该值后需重启前端（关闭"辰光Agent-前端 5173"窗口后重新运行 `start.bat`，或在 app 目录重新执行 `npm run dev`）。

**两种模式的数据完全隔离**：

- 演示数据模式的界面数据由前端内置，与后端数据库互不相干——在演示模式下的任何操作都不会写入 `chenguang.db`，切回真实模式也不会带走任何演示数据
- 真实模式的数据都存于后端数据库；想重置演示数据，可删除根目录 `chenguang.db` 后重新运行 `bootstrap_db.py` 与 `init_data.py`

## 7. 常见问题

- **提示"未检测到 Python"**：请安装 Python 3.10 及以上版本，安装时勾选 "Add Python to PATH"。
- **pip 安装失败**：可切换国内镜像源后重试：`pip config set global.index-url https://pypi.tuna.tsinghua.edu.cn/simple`
- **npm 安装失败**：确认已安装 Node.js 18 及以上版本。
- **提示"端口 8080/5173 已被占用，跳过启动"**：说明该服务已在运行，属正常情况；若想彻底重启，先关闭旧窗口。
- **登录页打不开或界面报错**：确认后端窗口没有报错、健康检查 http://localhost:8080/health 返回正常。
