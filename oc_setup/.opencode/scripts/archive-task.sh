#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: archive-task.sh [OPTIONS] [SHORT_DESCRIPTION]

Move the active task artifacts from .as_task/ into the configured archive
directory. Defaults come from the ## Archive section of .opencode/FLOW.md:
  dir: .as_archive
  format: <dt>_<short_description>
  dt: created
  dt_format: %Y-%m-%d

Options:
  --dir DIR             Archive root (relative to project root)
  --format TEMPLATE     Archive folder template; supports <dt>, <short_description>, <sd>
  --dt SOURCE           created | modified | now | none | <literal date>
  --dt-format FORMAT    strftime format for created/modified/now (default: %Y-%m-%d)
  --no-dt               Omit <dt> from the archive folder name
  --short TEXT          Short description (clamped to 4 words); also accepted positionally
  --root DIR            Project root (default: current directory / ancestor with .opencode)
  -h, --help            Show this help
EOF
}

trim() {
  local s="$1"
  s="${s#"${s%%[![:space:]]*}"}"
  s="${s%"${s##*[![:space:]]}"}"
  printf '%s' "$s"
}

unquote() {
  local s="$1"
  case "$s" in
    \"*\") s="${s#\"}"; s="${s%\"}" ;;
    \'*\') s="${s#\'}"; s="${s%\'}" ;;
  esac
  printf '%s' "$s"
}

slugify() {
  local s="$1"
  s="$(printf '%s' "$s" | tr '[:upper:]' '[:lower:]')"
  s="$(printf '%s' "$s" | sed -E 's/[^[:alnum:]]+/_/g; s/^_+//; s/_+$//; s/__+/_/g')"
  printf '%s' "$s"
}

limit_words() {
  local s="$1" max="${2:-4}" out="" count=0 part
  local -a parts=()
  IFS='_' read -r -a parts <<< "$s"
  for part in "${parts[@]}"; do
    [[ -n "$part" ]] || continue
    out="${out:+${out}_}$part"
    count=$((count + 1))
    if [[ "$count" -ge "$max" ]]; then
      break
    fi
  done
  printf '%s' "$out"
}

first_heading() {
  local file="$1" raw=""
  raw="$(grep -m1 -E '^#[[:space:]]+' "$file" 2>/dev/null || true)"
  raw="${raw#\#}"
  raw="$(trim "$raw")"
  raw="$(printf '%s' "$raw" | sed -E 's/^(Spec Delta|Spec|SPEC)[[:space:]:—-]+//I')"
  raw="$(printf '%s' "$raw" | sed -E 's/[[:space:]]+[—–-][[:space:]]+V[0-9]+.*$//I')"
  printf '%s' "$raw" | awk '{
    out = ""
    for (i = 1; i <= NF && i <= 4; i++) out = out (i > 1 ? "_" : "") $i
    printf "%s", out
  }'
}

mtime_epoch() {
  local file="$1"
  stat -c %Y "$file" 2>/dev/null || stat -f %m "$file" 2>/dev/null || date +%s
}

birth_epoch() {
  local file="$1" value=""
  value="$(stat -c %W "$file" 2>/dev/null || true)"
  if [[ -z "$value" || "$value" == "0" ]]; then
    value="$(stat -f %B "$file" 2>/dev/null || true)"
  fi
  if [[ -z "$value" || "$value" == "0" ]]; then
    value="$(mtime_epoch "$file")"
  fi
  printf '%s' "$value"
}

date_from_epoch() {
  local epoch="$1" format="$2"
  if date -d "@$epoch" +"$format" >/dev/null 2>&1; then
    date -d "@$epoch" +"$format"
  else
    date -r "$epoch" +"$format"
  fi
}

ROOT=""
CLI_DIR=""
CLI_FORMAT=""
CLI_FORMAT_SET=0
CLI_DT=""
CLI_DT_FORMAT=""
CLI_SHORT=""
CLI_POSITIONAL=""
CLI_NO_DT=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dir)
      [[ $# -ge 2 ]] || { echo "ARCHIVE_ERROR: --dir needs a value" >&2; exit 2; }
      CLI_DIR="$2"
      shift 2
      ;;
    --format)
      [[ $# -ge 2 ]] || { echo "ARCHIVE_ERROR: --format needs a value" >&2; exit 2; }
      CLI_FORMAT="$2"
      CLI_FORMAT_SET=1
      shift 2
      ;;
    --dt)
      [[ $# -ge 2 ]] || { echo "ARCHIVE_ERROR: --dt needs a value" >&2; exit 2; }
      CLI_DT="$2"
      shift 2
      ;;
    --dt-format)
      [[ $# -ge 2 ]] || { echo "ARCHIVE_ERROR: --dt-format needs a value" >&2; exit 2; }
      CLI_DT_FORMAT="$2"
      shift 2
      ;;
    --short)
      [[ $# -ge 2 ]] || { echo "ARCHIVE_ERROR: --short needs a value" >&2; exit 2; }
      CLI_SHORT="$2"
      shift 2
      ;;
    --no-dt)
      CLI_NO_DT=1
      CLI_DT="none"
      shift
      ;;
    --root)
      [[ $# -ge 2 ]] || { echo "ARCHIVE_ERROR: --root needs a value" >&2; exit 2; }
      ROOT="$2"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    --)
      shift
      while [[ $# -gt 0 ]]; do
        CLI_POSITIONAL="${CLI_POSITIONAL:+$CLI_POSITIONAL }$1"
        shift
      done
      ;;
    -*)
      echo "ARCHIVE_ERROR: unknown option $1" >&2
      usage >&2
      exit 2
      ;;
    *)
      CLI_POSITIONAL="${CLI_POSITIONAL:+$CLI_POSITIONAL }$1"
      shift
      ;;
  esac
done

if [[ -z "$ROOT" ]]; then
  ROOT="$PWD"
  probe="$PWD"
  while [[ "$probe" != "/" && ! -d "$probe/.opencode" ]]; do
    probe="$(dirname "$probe")"
  done
  if [[ -d "$probe/.opencode" ]]; then
    ROOT="$probe"
  fi
fi
if [[ ! -d "$ROOT" ]]; then
  echo "ARCHIVE_ERROR: project root not found: $ROOT" >&2
  exit 1
fi

ROOT="$(cd "$ROOT" && pwd)"

FLOW_DIR=".as_archive"
FLOW_FORMAT="<dt>_<short_description>"
FLOW_DT="created"
FLOW_DT_FORMAT="%Y-%m-%d"

if [[ -f "$ROOT/.opencode/FLOW.md" ]]; then
  section="$(awk '
    /^##[[:space:]]+Archive[[:space:]]*$/ { inside = 1; next }
    /^##[[:space:]]/ { inside = 0 }
    inside { print }
  ' "$ROOT/.opencode/FLOW.md")"
  while IFS= read -r line; do
    [[ -n "$(trim "$line")" ]] || continue
    key="$(trim "${line%%:*}")"
    value="$(trim "${line#*:}")"
    value="$(unquote "$value")"
    case "$key" in
      dir) FLOW_DIR="$value" ;;
      format) FLOW_FORMAT="$value" ;;
      dt) FLOW_DT="$value" ;;
      dt_format) FLOW_DT_FORMAT="$value" ;;
    esac
  done <<< "$section"
fi

ARCHIVE_DIR="${CLI_DIR:-$FLOW_DIR}"
if [[ "$CLI_FORMAT_SET" -eq 1 ]]; then
  ARCHIVE_FORMAT="$CLI_FORMAT"
else
  ARCHIVE_FORMAT="$FLOW_FORMAT"
fi
ARCHIVE_DT="${CLI_DT:-$FLOW_DT}"
ARCHIVE_DT_FORMAT="${CLI_DT_FORMAT:-$FLOW_DT_FORMAT}"
[[ -n "$ARCHIVE_DIR" ]] || ARCHIVE_DIR=".as_archive"
if [[ "$CLI_FORMAT_SET" -ne 1 && -z "$ARCHIVE_FORMAT" ]]; then
  ARCHIVE_FORMAT="<dt>_<short_description>"
fi
[[ -n "$ARCHIVE_DT" ]] || ARCHIVE_DT="created"
[[ -n "$ARCHIVE_DT_FORMAT" ]] || ARCHIVE_DT_FORMAT="%Y-%m-%d"

# Paths in FLOW.md are project-root relative; treat a leading slash as root-relative.
ARCHIVE_DIR="${ARCHIVE_DIR#/}"
ARCHIVE_DIR="${ARCHIVE_DIR#./}"
ARCHIVE_DIR="${ARCHIVE_DIR%/}"
[[ -n "$ARCHIVE_DIR" ]] || ARCHIVE_DIR="."

ACTIVE="$ROOT/.as_task"
if [[ ! -d "$ACTIVE" ]]; then
  echo "ARCHIVE_ERROR: no active task directory at .as_task/" >&2
  exit 1
fi

shopt -s nullglob
entries=()
for entry in "$ACTIVE"/*; do
  [[ -e "$entry" ]] || continue
  [[ "$(basename "$entry")" == "language.json" ]] && continue
  entries+=("$entry")
done
if [[ ${#entries[@]} -eq 0 ]]; then
  echo "ARCHIVE_ERROR: .as_task/ has no active spec or plan to archive" >&2
  exit 1
fi

spec_file=""
for candidate in "$ACTIVE/SPEC.md" "$ACTIVE"/SPEC*.md "$ACTIVE"/spec/SPEC*.md "$ACTIVE/plan.md" "${entries[@]}"; do
  [[ -f "$candidate" ]] || continue
  spec_file="$candidate"
  break
done

SHORT_RAW="${CLI_SHORT:-$CLI_POSITIONAL}"
if [[ -z "$SHORT_RAW" && -n "$spec_file" ]]; then
  SHORT_RAW="$(first_heading "$spec_file")"
fi
SHORT="$(limit_words "$(slugify "$SHORT_RAW")" 4)"
if [[ -z "$SHORT" ]]; then
  SHORT="task"
fi

NO_DT=0
if [[ "$CLI_NO_DT" -eq 1 || "$ARCHIVE_DT" == "none" || -z "$ARCHIVE_DT" ]]; then
  NO_DT=1
  DT_VALUE=""
else
  case "$ARCHIVE_DT" in
    created)
      if [[ -n "$spec_file" ]]; then
        DT_VALUE="$(date_from_epoch "$(birth_epoch "$spec_file")" "$ARCHIVE_DT_FORMAT")"
      else
        DT_VALUE="$(date +"$ARCHIVE_DT_FORMAT")"
      fi
      ;;
    modified)
      if [[ -n "$spec_file" ]]; then
        DT_VALUE="$(date_from_epoch "$(mtime_epoch "$spec_file")" "$ARCHIVE_DT_FORMAT")"
      else
        DT_VALUE="$(date +"$ARCHIVE_DT_FORMAT")"
      fi
      ;;
    now)
      DT_VALUE="$(date +"$ARCHIVE_DT_FORMAT")"
      ;;
    *)
      DT_VALUE="$ARCHIVE_DT"
      ;;
  esac
fi

name="$ARCHIVE_FORMAT"
name="${name//<dt>/$DT_VALUE}"
name="${name//<short_description>/$SHORT}"
name="${name//<sd>/$SHORT}"
if [[ "$NO_DT" -eq 1 || -z "$DT_VALUE" ]]; then
  name="$(printf '%s' "$name" | sed -E 's/^[_-]+//; s/[_-]+$//; s/__+/_/g; s/--+/-/g')"
fi
if [[ -z "$name" ]]; then
  echo "ARCHIVE_ERROR: archive name is empty (check format: $ARCHIVE_FORMAT)" >&2
  exit 1
fi

DEST_ROOT="$ROOT/$ARCHIVE_DIR"
mkdir -p "$DEST_ROOT"
dest="$DEST_ROOT/$name"
if [[ -e "$dest" ]]; then
  base="$dest"
  n=2
  while [[ -e "$dest" ]]; do
    dest="${base}_$n"
    n=$((n + 1))
  done
fi
mkdir -p "$dest"

moved=()
for entry in "${entries[@]}"; do
  mv "$entry" "$dest/"
  moved+=("$(basename "$entry")")
done

dest_rel="${dest#"$ROOT"/}"
echo "ARCHIVED: $dest_rel"
printf 'MOVED:'
printf ' %s' "${moved[@]}"
printf '\n'
