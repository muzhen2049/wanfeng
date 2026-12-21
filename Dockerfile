# 晚风 · 生产镜像
# 构建：docker build -t wanfeng .
# 运行：docker run -p 8787:8787 --env-file .env -v wanfeng_data:/app/data wanfeng

FROM node:22-bookworm-slim

WORKDIR /app

# 先装依赖（包括构建工具），再复制源码
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# 构建前端静态资源 + 编译后端 TypeScript；然后裁掉 devDependencies
RUN npm run build && npm prune --omit=dev

ENV NODE_ENV=production \
    PORT=8787 \
    WANFENG_DATA_DIR=/app/data

RUN mkdir -p /app/data && chown -R node:node /app
USER node
VOLUME ["/app/data"]
EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8787) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist-server/index.js"]
