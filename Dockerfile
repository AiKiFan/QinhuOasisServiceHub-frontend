# ================================================================
# 前端镜像：多阶段构建
#   builder 阶段用 Node 构建 H5，runtime 阶段用 Nginx 托管纯静态产物
#   对外入口与 /api 反向代理由 deploy/nginx/gateway.conf 所在的网关容器承担
#
# 构建（由 deploy/docker-compose.yml 调用，也可手动执行）：
#   docker build -f QinhuOasisServiceHub-frontend/Dockerfile \
#                -t qinhu-oasis-frontend ./QinhuOasisServiceHub-frontend
# ================================================================

# ── 构建阶段 ──────────────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /build

# npm 源。国内服务器构建时传淘宝镜像可大幅提速：
#   --build-arg NPM_REGISTRY=https://registry.npmmirror.com
# 留空则用官方源，本地或海外构建无需改动。
ARG NPM_REGISTRY
RUN if [ -n "$NPM_REGISTRY" ]; then npm config set registry "$NPM_REGISTRY"; fi

# 构建期变量：Vite 只能读取构建时注入的值，运行时再传已来不及
# MINIO 地址必须是浏览器可访问的地址（前端用它拼接图片 URL）
ARG VITE_MINIO_BASE_URL
ARG VITE_API_BASE_URL
ENV VITE_MINIO_BASE_URL=$VITE_MINIO_BASE_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

# 先装依赖，源码变动时可复用该层缓存
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# H5 产物输出到 dist/build/h5
RUN npm run build:h5

# ── 运行阶段 ──────────────────────────────────────────────
FROM nginx:1.27-alpine

COPY --from=builder /build/dist/build/h5 /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
