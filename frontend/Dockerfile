# Build stage
FROM oven/bun:1-alpine AS builder

WORKDIR /app

#Compila eines per buildejar el dockerfile del frontend
RUN apk add --no-cache python3 make g++

COPY package.json bun.lock* ./
RUN bun install

COPY . .

# The site is static: every PUBLIC_ variable is read while building and written
# into the files, so it arrives as a build argument rather than as container
# environment. Changing one means rebuilding the image.
ARG PUBLIC_POCKETBASE_URL
ARG PUBLIC_APP_URL
ARG PUBLIC_REGISTRATION_OPEN=false
# The weekend's activities, each off unless `true` (frontend/.env.example).
ARG PUBLIC_MISSIONS_ENABLED=false
ARG PUBLIC_VR_ENABLED=false
ARG PUBLIC_PITCH_ENABLED=false
ENV PUBLIC_POCKETBASE_URL=$PUBLIC_POCKETBASE_URL \
	PUBLIC_APP_URL=$PUBLIC_APP_URL \
	PUBLIC_REGISTRATION_OPEN=$PUBLIC_REGISTRATION_OPEN \
	PUBLIC_MISSIONS_ENABLED=$PUBLIC_MISSIONS_ENABLED \
	PUBLIC_VR_ENABLED=$PUBLIC_VR_ENABLED \
	PUBLIC_PITCH_ENABLED=$PUBLIC_PITCH_ENABLED

RUN bun run build

# Serve stage: files only, no runtime of our own.
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/build /usr/share/nginx/html

EXPOSE 3000
