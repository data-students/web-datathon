# Build stage
FROM oven/bun:1-alpine AS builder

WORKDIR /app

#Compila eines per buildejar el dockerfile del frontend
RUN apk add --no-cache python3 make g++ 

# Copy dependency files
COPY package.json bun.lock* ./

# Install dependencies (including devDependencies for build)
RUN bun install

# Copy source code
COPY . .

# Build the application
RUN bun run build

# Run stage
FROM oven/bun:1-alpine

WORKDIR /app

# Copy built artifacts and package.json
# Bun adapter builds to build/index.js usually (or just build/)
COPY --from=builder /app/build ./build
COPY --from=builder /app/package.json ./package.json

# Install production dependencies (if any runtime specific ones are needed, but adapter-bun usually bundles)
RUN bun install --production

# Expose port (Bun adapter defaults to 3000)
EXPOSE 3000

# Start the application
CMD ["bun", "build/index.js"]
