#!/usr/bin/env bash
# Inputs: an isolated, prepared WoWSims source tree and the toolchain in README.md.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
out="$root/public/engine"
cd "${1:?Pass the prepared WoWSims Forever source directory}"
test -f sim/core/proto/api.pb.go
test -f assets/database/db.bin
revision=$(git rev-parse HEAD)
if [[ "$revision" != 262e1ca1ebcdb3a54d3c3b2c10f4478accab5def ]]; then
  printf 'Expected the pinned WoWSims revision, got %s\n' "$revision" >&2
  exit 1
fi
if ! git diff --quiet HEAD -- sim assets/database go.mod go.sum proto; then
  printf 'WoWSims engine or tracked game data differ from the pinned source\n' >&2
  exit 1
fi
mkdir -p "$out"
GOOS=js GOARCH=wasm go build -tags with_db -ldflags="-w -s" -o "$out/player.wasm" "$root/bridge/main.go"
gzip -n -f -6 "$out/player.wasm"
mv "$out/player.wasm.gz" "$out/player.gz"
cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" "$out/"
cp "$(go env GOROOT)/LICENSE" "$out/Go-LICENSE.txt"
cp LICENSE "$out/WoWSims-LICENSE.txt"
install -m 644 "$(go list -m -f '{{.Dir}}' google.golang.org/protobuf)/LICENSE" "$out/protobuf-LICENSE.txt"
(
  cd "$out"
  node --input-type=module -e '
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { argv } from "node:process";
const digest = name => createHash("sha256").update(readFileSync(name)).digest("hex");
writeFileSync("build-source.json", JSON.stringify({
  engineRevision: argv[1], playerSha256: digest("player.gz"), loaderSha256: digest("wasm_exec.js")
}, null, 2) + "\n");
' "$revision"
)
