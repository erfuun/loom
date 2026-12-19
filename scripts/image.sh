#!/bin/sh
set -eu
cd "$(dirname "$0")/../examples/studio"
stage=$(mktemp -d ./image-XXXXXX)
trap 'rm -rf "$stage"' EXIT
cp Dockerfile package*.json api.ts server.ts "$stage/"
cp -R public "$stage/"
# Both runtime dependencies are pure JS. Keep registry access on the build host.
npm ci --prefix "$stage" --omit=dev --ignore-scripts
docker build -t "${1:-loom-studio:local}" "$stage"
