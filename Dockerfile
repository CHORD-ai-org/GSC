# GSC 生产镜像（单容器：API + 前端产物同进程，同域免 CORS）。
#
# 为什么用预构建 dist 而不是在镜像里 build：
#   Railway 的 Linux 构建里，rollup 的解析器处理 react-dom 的 CJS 包裹时报
#   「Code is nested too deeply」（Windows 本机构建正常）——平台原生包差异。
#   产物是纯 JS/CSS 静态文件，跨平台一致，因此改为「构建在本地、镜像只装运行层」。
#   代价：必须保证 dist 与 commit 同步（发版前跑 npm run build）。
#
# 运行时用 `node server/index.ts` 直接跑 TS：Node 22.18+ 默认类型剥离。

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8788

COPY package*.json ./
RUN npm ci --omit=dev

# server 会 import src/lib 里的共享类型与常量，两个目录都要带上
COPY server ./server
COPY src ./src
COPY dist ./dist
COPY certs ./certs

# agents-tutorial.ts 在模块加载时读这个文件（缺了直接崩）
COPY docs/agents ./docs/agents

EXPOSE 8788

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/healthz" >/dev/null || exit 1

CMD ["node", "server/index.ts"]
