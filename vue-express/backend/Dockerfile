# Backend (Express). Build από τη ρίζα του repo: docker build -f backend/Dockerfile .
FROM node:22-alpine
WORKDIR /app

# Πρώτα μόνο τα package.json: το npm ci μένει στην cache όσο δεν αλλάζουν οι εξαρτήσεις.
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --omit=dev --no-audit --no-fund

COPY shared shared
COPY backend/src backend/src
COPY db db

ENV NODE_ENV=production PORT=3000
EXPOSE 3000
USER node
CMD ["node", "backend/src/index.js"]
