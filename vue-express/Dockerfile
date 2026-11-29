# UniPoint σε ΕΝΑ container (π.χ. Render): το Express σερβίρει και το build του frontend.
#   docker build -t unipoint .   ·   docker run -p 3000:3000 --env-file .env unipoint
# Στην εκκίνηση: migrations (MIGRATE_ON_START) και, σε άδεια βάση, δεδομένα επίδειξης (SEED_IF_EMPTY).

# 1. Build του frontend (Vite)
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --no-audit --no-fund --ignore-scripts
COPY shared shared
COPY frontend frontend
RUN npm run build -w frontend

# 2. Εκτέλεση: μόνο ό,τι χρειάζεται ο server
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --omit=dev --no-audit --no-fund --ignore-scripts
COPY shared shared
COPY backend/src backend/src
COPY db db
COPY --from=build /app/frontend/dist frontend/dist

ENV NODE_ENV=production PORT=3000 SERVE_FRONTEND=true MIGRATE_ON_START=true
EXPOSE 3000
USER node
CMD ["node", "backend/src/index.js"]
