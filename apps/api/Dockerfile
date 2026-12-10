FROM node:24-slim
WORKDIR /app
RUN npm install -g pnpm@9.2.0
# we run on the CPU, so skip the very large GPU files
ENV ONNXRUNTIME_NODE_INSTALL_CUDA=skip

# install packages first, so Docker can reuse this step when only code changes
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile

# download the embedding model once, while building the image
ENV MODEL_CACHE_DIR=/app/model-cache
COPY apps/api/scripts apps/api/scripts
RUN cd apps/api && node scripts/download-model.mjs

COPY apps/api apps/api
RUN pnpm --filter api build

WORKDIR /app/apps/api
CMD ["node", "dist/server.js"]
