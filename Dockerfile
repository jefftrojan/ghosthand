FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev
FROM node:24-bookworm-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY assembly.mjs forge-api.mjs server.mjs package.json ./
COPY src/forge-model.ts ./src/forge-model.ts
USER node
EXPOSE 8080
CMD ["node","server.mjs"]
