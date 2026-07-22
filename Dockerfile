# Multi-stage Dockerfile for building TypeScript Node app
FROM node:18-alpine AS builder
WORKDIR /app

# Install dependencies
COPY package.json package-lock.json* ./
RUN npm ci --legacy-peer-deps

# Copy source and build
COPY . .
RUN npm run build

# Production image
FROM node:18-alpine
WORKDIR /app
ENV NODE_ENV=production

# Copy built artifacts and package metadata
COPY --from=builder /app/package.json ./
COPY --from=builder /app/dist ./dist

# Install production deps
RUN npm ci --only=production --legacy-peer-deps

EXPOSE 5000
CMD ["node", "dist/server.js"]
