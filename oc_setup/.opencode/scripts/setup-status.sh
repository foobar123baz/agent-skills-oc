#!/usr/bin/env bash
set -euo pipefail

root="${1:-}"
if [ -z "$root" ]; then
  root="$PWD"
  while [ "$root" != "/" ] && [ ! -d "$root/.opencode" ]; do
    root="$(dirname "$root")"
  done
fi

flow_state="$root/.opencode/.setup/flow.json"
agents_state="$root/.opencode/.setup/agents.json"
flow_doc="$root/.opencode/FLOW.md"

has_config=0
for f in "$root/opencode.json" "$root/opencode.jsonc" \
         "$root/.opencode/opencode.json" "$root/.opencode/opencode.jsonc"; do
  if [ -f "$f" ]; then
    has_config=1
    break
  fi
done

flow_ready=0
if [ -f "$flow_state" ] && [ -f "$flow_doc" ] && grep -Eq '"apply"[[:space:]]*:[[:space:]]*true' "$flow_state"; then
  flow_ready=1
fi

agents_ready=0
if [ "$has_config" -eq 1 ] && [ -f "$agents_state" ] && grep -Eq '"apply"[[:space:]]*:[[:space:]]*true' "$agents_state"; then
  agents_ready=1
fi

if [ "$flow_ready" -eq 1 ] && [ "$agents_ready" -eq 1 ]; then
  echo "SETUP_STATUS: ready"
  exit 0
fi

missing=""
if [ "$flow_ready" -eq 0 ]; then
  missing="/setup-flow"
fi
if [ "$agents_ready" -eq 0 ]; then
  if [ -n "$missing" ]; then
    missing="$missing and /setup-agents"
  else
    missing="/setup-agents"
  fi
fi

echo "SETUP_STATUS: not_configured — run $missing before using this command."
