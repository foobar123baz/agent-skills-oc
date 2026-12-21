#!/usr/bin/env bash
set -euo pipefail

mode="${1:-}"
root="${2:-}"
if [ -z "$root" ]; then
  root="$PWD"
  while [ "$root" != "/" ] && [ ! -d "$root/.opencode" ]; do
    root="$(dirname "$root")"
  done
fi

active_dir="$root/.opencode/commands"
disabled_dir="$root/.opencode/.disabled/commands"
setup_names=(setup-agents.md setup-flow.md setup-check.md setup-sync.md)
flow_state="$root/.opencode/.setup/flow.json"
setup_agents_allowed=0
if [ -f "$flow_state" ] && grep -Eq '"apply"[[:space:]]*:[[:space:]]*true' "$flow_state"; then
  setup_agents_allowed=1
fi

case "$mode" in
  hide|show) ;;
  *) echo "Usage: $(basename "$0") hide|show [project-root]" >&2; exit 2 ;;
esac

mkdir -p "$active_dir" "$disabled_dir"

changed=0
moved=()

for name in "${setup_names[@]}"; do
  if [ "$mode" = "hide" ] && [ -f "$active_dir/$name" ]; then
    mv "$active_dir/$name" "$disabled_dir/$name"
    moved+=("/${name%.md}")
    changed=1
  elif [ "$mode" = "show" ] && [ -f "$disabled_dir/$name" ]; then
    if [ "$name" = "setup-agents.md" ] && [ "$setup_agents_allowed" -eq 0 ]; then
      continue
    fi
    mv "$disabled_dir/$name" "$active_dir/$name"
    moved+=("/${name%.md}")
    changed=1
  fi
done

if [ "$changed" -eq 0 ]; then
  missing=0
  for name in "${setup_names[@]}"; do
    if [ "$mode" = "hide" ]; then
      [ -f "$disabled_dir/$name" ] || missing=1
    elif [ "$name" = "setup-agents.md" ] && [ "$setup_agents_allowed" -eq 0 ]; then
      [ -f "$active_dir/$name" ] || [ -f "$disabled_dir/$name" ] || missing=1
    else
      [ -f "$active_dir/$name" ] || missing=1
    fi
  done
  if [ "$missing" -eq 1 ]; then
    if [ "$mode" = "hide" ]; then
      echo "MISSING: setup commands not found in .opencode/commands/ or .opencode/.disabled/commands/; nothing to hide."
    else
      echo "MISSING: setup commands not found in .opencode/commands/ or .opencode/.disabled/commands/; nothing to show."
    fi
    exit 0
  fi
fi

# Toggle the switch: only one of /hide-setup and /show-setup is active.
if [ "$mode" = "hide" ]; then
  if [ -f "$active_dir/hide-setup.md" ]; then
    mv "$active_dir/hide-setup.md" "$disabled_dir/hide-setup.md"
    changed=1
  fi
  if [ -f "$disabled_dir/show-setup.md" ]; then
    mv "$disabled_dir/show-setup.md" "$active_dir/show-setup.md"
    changed=1
  fi
  if [ "$changed" -eq 0 ]; then
    echo "ALREADY_HIDDEN: setup commands are already hidden; /show-setup is active."
  elif [ "${#moved[@]}" -gt 0 ]; then
    echo "HIDDEN: moved ${moved[*]} to .opencode/.disabled/commands/; /hide-setup is now disabled, /show-setup is now available."
  else
    echo "HIDDEN: setup command switch updated; /hide-setup is now disabled, /show-setup is now available."
  fi
else
  if [ -f "$active_dir/show-setup.md" ]; then
    mv "$active_dir/show-setup.md" "$disabled_dir/show-setup.md"
    changed=1
  fi
  if [ -f "$disabled_dir/hide-setup.md" ]; then
    mv "$disabled_dir/hide-setup.md" "$active_dir/hide-setup.md"
    changed=1
  fi
  if [ "$changed" -eq 0 ]; then
    echo "ALREADY_SHOWN: setup commands are already visible; /hide-setup is active."
  elif [ "${#moved[@]}" -gt 0 ]; then
    echo "SHOWN: moved ${moved[*]} back to .opencode/commands/; /show-setup is now disabled, /hide-setup is now available."
  else
    echo "SHOWN: setup command switch updated; /show-setup is now disabled, /hide-setup is now available."
  fi
fi
