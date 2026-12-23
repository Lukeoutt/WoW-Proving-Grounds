#!/usr/bin/env bash
# Run the native recorder against the same pinned upstream checkout as the WASM.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
source_dir=${1:?Pass the prepared WoWSims Forever source directory}
spec=${2:-"$root/bridge/replay.spec.example.json"}
revision=$(git -C "$source_dir" rev-parse HEAD)
if [[ "$revision" != 262e1ca1ebcdb3a54d3c3b2c10f4478accab5def ]]; then
  printf 'Expected the pinned WoWSims revision, got %s\n' "$revision" >&2
  exit 1
fi
if ! git -C "$source_dir" diff --quiet HEAD -- sim assets/database go.mod go.sum proto; then
  printf 'WoWSims engine or tracked game data differ from the pinned source\n' >&2
  exit 1
fi
spec=$(cd "$(dirname "$spec")" && pwd)/$(basename "$spec")
cd "$source_dir"
go run -mod=readonly -tags with_db "$root/bridge/reference.go" "$spec" "$root/docs/references/candidate.url.txt"
