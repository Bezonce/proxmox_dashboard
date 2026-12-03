#!/bin/sh
# Run by ./deploy.sh before anything is sent. A failure stops the deploy.
set -eu
cd "$(dirname "$0")/.."
PY=python3
[ -x .venv/bin/python ] && PY=.venv/bin/python
$PY -m compileall -q app.py pages services torrent styles
if $PY -c 'import pytest' 2>/dev/null; then $PY -m pytest -q tests; fi
