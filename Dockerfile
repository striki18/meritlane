# syntax=docker/dockerfile:1

FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
COPY package.json package-lock.json ./
RUN npm ci
COPY src ./src
COPY migrations ./migrations
COPY scripts ./scripts
RUN npm run build:frontend \
 && node --check scripts/local/server.mjs \
 && node --check scripts/local/mailer.mjs

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production \
    PORT=8080 \
    MERITLANE_DATA_DIR=/data
WORKDIR /app
RUN apt-get update \
 && apt-get install -y --no-install-recommends gosu \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /data \
 && chown node:node /data
COPY --from=build /app/package.json ./
COPY --from=build /app/src ./src
COPY --from=build /app/migrations ./migrations
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/dist/frontend ./dist/frontend
COPY docker-entrypoint.sh /usr/local/bin/meritlane-entrypoint
RUN sed -i 's/\r$//' /usr/local/bin/meritlane-entrypoint \
 && chmod +x /usr/local/bin/meritlane-entrypoint
EXPOSE 8080
ENTRYPOINT ["meritlane-entrypoint"]
CMD ["node", "scripts/local/server.mjs"]
