# syntax=docker/dockerfile:1
# Image de production : frontend (Vue) compilé, backend (Fastify) compilé,
# runtime minimal Node 22 alpine exécuté par un utilisateur non-root.

# --- 1. Build du frontend ---------------------------------------------------
FROM node:22-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# --- 2. Build du backend + dépendances de production -----------------------
FROM node:22-alpine AS backend-build
# better-sqlite3 (sans prebuild-install) se compile depuis les sources :
# outils de build uniquement dans ce stage, absents de l'image runtime.
RUN apk add --no-cache python3 make g++
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY backend/ ./
RUN npm run build \
 && npm prune --omit=dev --no-audit --no-fund

# --- 3. Runtime lean --------------------------------------------------------
FROM node:22-alpine AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    DATABASE_PATH=/app/data/todo.db
WORKDIR /app

COPY --from=backend-build --chown=node:node /app/backend/dist ./dist
COPY --from=backend-build --chown=node:node /app/backend/node_modules ./node_modules
COPY --from=backend-build --chown=node:node /app/backend/package.json ./package.json
COPY --from=frontend-build --chown=node:node /app/frontend/dist ./public

RUN mkdir -p /app/data && chown node:node /app/data

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:${PORT}/health || exit 1

CMD ["node", "dist/index.js"]
