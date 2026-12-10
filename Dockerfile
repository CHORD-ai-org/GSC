# GSC 生产镜像：**同一个镜像**跑 api 与 worker（compose 拓扑不变），
# 并带上前端产物，让单容器部署（Railway）也能把页面一起服务出去。
#
# 不靠 nixpacks 默认构建：它不跑 `vite build`，镜像里没有 dist/，前端直接 404。
# 运行时直接跑 TS：Node 22.18+ 默认启用类型剥离。
# Vite 在 build 时内联 VITE_*，所以前端变量必须是 build arg（运行期再设无效）。

FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .

ARG VITE_SUPABASE_URL=""
ARG VITE_SUPABASE_ANON_KEY=""
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY

RUN npm run build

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
COPY --from=build /app/dist ./dist
COPY certs ./certs

EXPOSE 8788

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/healthz" >/dev/null || exit 1

CMD ["node", "server/index.ts"]
