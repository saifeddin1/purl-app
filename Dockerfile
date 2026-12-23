FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3001 DB_FILE=/data/purl.db
COPY --from=build /app/package.json /app/tsconfig.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/shared ./shared
COPY --from=build /app/server ./server
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3001
ARG VERSION=dev
ENV PURL_VERSION=$VERSION
LABEL org.opencontainers.image.revision=$VERSION org.opencontainers.image.source=https://github.com/saifeddin1/purl-app
CMD ["node", "--max-old-space-size=256", "--disable-warning=ExperimentalWarning", "--import", "tsx", "server/index.ts"]
