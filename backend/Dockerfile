# Stage 1: Build the Go binary
FROM golang:1.25-alpine AS builder

WORKDIR /app

# Copy dependency files first (better layer caching)
COPY go.mod go.sum ./
RUN go mod download

# Copy source and build
COPY . .
RUN go build -o pocketbase main.go

# Stage 2: Minimal production image
# Pinned: `latest` changes under a rebuild, and a rebuild on an event day must
# produce the image that was tested. Bump it on purpose, between events.
FROM alpine:3.24.4

RUN apk add --no-cache ca-certificates libc6-compat

WORKDIR /app

# The binary, with the email templates //go:embed-ed into it, and the schema.
# `serve` applies pb_migrations/ on start, so an image run without a checkout
# next to it still boots into the right schema. docker-compose.yml mounts the
# folder over this copy in development, so edits land without a rebuild.
COPY --from=builder /app/pocketbase .
COPY pb_migrations ./pb_migrations

RUN chmod +x /app/pocketbase

EXPOSE 8090

CMD ["/app/pocketbase", "serve", "--http=0.0.0.0:8090"]