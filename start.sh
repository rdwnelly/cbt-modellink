#!/usr/bin/env bash

# Script untuk menjalankan CBT E School Web Server langsung dari root folder
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

echo "=================================================="
echo "🚀 Memulai Server CBT E School..."
echo "📍 Folder: $DIR/web"
echo "🌐 URL: http://localhost:3000"
echo "=================================================="

npm run dev --prefix web
