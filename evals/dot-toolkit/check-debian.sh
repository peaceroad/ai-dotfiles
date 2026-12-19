#!/usr/bin/env bash
# Run from the repository root. Only the two public source trees enter the container.
set -euo pipefail

# Docker Official Image node:24-trixie-slim, linux/amd64 manifest.
image=node:24-trixie-slim@sha256:b44e0a7ec392495ac86efbc9de372f1924e45c4921257ff8692af039930cd2bb
docker run --rm -i --platform linux/amd64 --user node \
  --network none --read-only --cap-drop ALL --security-opt no-new-privileges \
  --mount "type=bind,src=$PWD/plugins/dot-toolkit,dst=/src/plugins/dot-toolkit,readonly" \
  --mount "type=bind,src=$PWD/evals/dot-toolkit,dst=/src/evals/dot-toolkit,readonly" \
  --tmpfs /workspace/scratch:rw,nosuid,nodev,mode=1777,size=256m \
  --tmpfs /tmp:rw,nosuid,nodev,mode=1777,size=64m \
  --env TMPDIR=/workspace/scratch --workdir /src \
  "$image" bash -euo pipefail <<'CHECK'
source /etc/os-release
[[ $ID == debian && $VERSION_ID == 13 && $(uname -m) == x86_64 ]]
[[ $(node -p 'process.versions.node.split(".")[0]') == 24 ]]
[[ $EUID != 0 && -w $TMPDIR && ! -e /workspace/shared && ! -L /workspace/shared ]]
if command -v sudo >/dev/null; then
  echo "Unexpected sudo in the runtime image" >&2
  exit 1
fi

# Local test runs may skip POSIX fixtures. Every one must run in this job.
node --test --test-reporter=tap evals/dot-toolkit/scripts.test.mjs | tee /tmp/helpers.tap
grep -Fxq '# skipped 0' /tmp/helpers.tap
CHECK
