# Alpine does not work here: the embedding library needs "slim" (Debian) Linux.

# Step 1: turn the TypeScript into JavaScript. This stage is thrown away.
FROM node:24-slim AS build
WORKDIR /app
ENV ONNXRUNTIME_NODE_INSTALL_CUDA=skip
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
RUN npx --yes pnpm@9.2.0 install --frozen-lockfile
COPY apps/api apps/api
RUN cd apps/api && npx --yes pnpm@9.2.0 build

# Step 2: the small image that actually runs
FROM node:24-slim
WORKDIR /app
# we run on the CPU, so skip the very large GPU files
ENV ONNXRUNTIME_NODE_INSTALL_CUDA=skip
# taking this file from step 1 makes Docker wait for it, so the two installs do not
# run at the same time (that needs too much memory on a small machine)
COPY --from=build /app/package.json ./
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
# install only what is needed to run, then delete what a Linux server never uses:
# the browser version of the model runner, Mac and Windows files, and download caches.
# (all in one RUN, otherwise the image does not get smaller)
RUN npx --yes pnpm@9.2.0 install --prod --frozen-lockfile \
  && rm -rf node_modules/.pnpm/onnxruntime-web* \
  && rm -rf node_modules/.pnpm/onnxruntime-node*/node_modules/onnxruntime-node/bin/*/darwin \
  && rm -rf node_modules/.pnpm/onnxruntime-node*/node_modules/onnxruntime-node/bin/*/win32 \
  && rm -rf /root/.local /root/.npm /root/.cache

# download the embedding model once, while building the image
ENV MODEL_CACHE_DIR=/app/model-cache
COPY apps/api/scripts apps/api/scripts
RUN cd apps/api && node scripts/download-model.mjs

COPY --from=build /app/apps/api/dist apps/api/dist
WORKDIR /app/apps/api
CMD ["node", "dist/server.js"]
