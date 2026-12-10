FROM node:24-slim
WORKDIR /app
RUN npm install -g pnpm@9.2.0

# install packages first, so Docker can reuse this step when only code changes
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile

COPY apps/api apps/api
RUN pnpm --filter api build

WORKDIR /app/apps/api
CMD ["node", "dist/server.js"]
