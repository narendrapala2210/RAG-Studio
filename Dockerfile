# ==============================================================================
# Multi-Stage Dockerfile for NARVEX Enterprise RAG
# Stage 1: Build TypeScript source code into ESM bundles
# ==============================================================================
FROM node:20-alpine AS builder

WORKDIR /app

# Install build dependencies
COPY package*.json tsconfig.json ./
RUN npm ci

# Copy source files
COPY src/ ./src/

# Compile TypeScript and build bundles (dist/server.js and dist/workers.js)
RUN npm run build

# ==============================================================================
# Stage 2: Production runtime image
# ==============================================================================
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

# Install only production dependencies
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy pre-built bundles from builder stage
COPY --from=builder /app/dist ./dist

# Copy static frontend assets
COPY public ./public

# Create required runtime directories for document uploads and local data
RUN mkdir -p uploads data && chown -R node:node /app

# Switch to non-root secure user
USER node

# Expose standard API port
EXPOSE 3000

# Default entrypoint runs the API server
CMD ["node", "dist/server.js"]
