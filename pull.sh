#!/bin/bash
set -e

REPO_DIR="/opt/evolution-api-zsystem"
IMAGE_NAME="evolution-api-zsystem:local"
COMPOSE_FILE="/opt/evolution/docker-compose.yaml"

echo "=== Pull del repo ==="
cd "$REPO_DIR"
git pull origin zsystem-lid-fix

echo "=== Build de la imagen ==="
docker build -t "$IMAGE_NAME" .

echo "=== Actualizando docker-compose.yaml ==="
sed -i "s|image: .*evolution-api.*|image: $IMAGE_NAME|" "$COMPOSE_FILE"

echo "=== Reiniciando contenedor ==="
cd /opt/evolution
docker compose up -d api

echo "=== Listo ==="
docker ps | grep evolution_api
