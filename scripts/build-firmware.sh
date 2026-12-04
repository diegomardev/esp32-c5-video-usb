#!/usr/bin/env bash
set -euo pipefail
task_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
: "${IDF_PATH:?Set IDF_PATH to the pinned ESP-IDF checkout and source its export.sh}"
expected_idf="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["esp_idf_commit"])' "$task_root/firmware/upstream.json")"
if [[ "$(git -C "$IDF_PATH" rev-parse HEAD)" != "$expected_idf" ]]; then
  echo 'Wrong ESP-IDF revision; use the isolated video SDK.' >&2
  exit 1
fi
python3 "$task_root/scripts/prepare-firmware.py"
cd "$task_root/work/firmware-project"
idf.py -DIDF_TARGET=esp32c5 build
python3 "$task_root/scripts/verify-firmware.py" build
