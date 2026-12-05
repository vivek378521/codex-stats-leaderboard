#!/usr/bin/env bash
# codex-stats Token Wrapped runner.
#
#   curl -fsSL https://codex-stats-leaderboard.vercel.app/wrapped.sh | bash
#
# Installs codex-stats if needed, then calculates your all-time total and opens
# the local publish dialog. Nothing is sent until you type a name and click
# Publish to leaderboard. Builds without the total-only flow fall back to the
# full dashboard, where the Token Wrapped button opens the same wrap.
set -euo pipefail

say() { printf 'codex-stats: %s\n' "$*" >&2; }
have() { command -v "$1" >/dev/null 2>&1; }

venv_bin() {
  printf '%s\n' "${XDG_DATA_HOME:-$HOME/.local/share}/codex-stats/venv/bin/codex-stats"
}

candidate_paths() {
  printf '%s\n' \
    "${PIPX_BIN_DIR:-$HOME/.local/bin}/codex-stats" \
    "$HOME/.local/bin/codex-stats" \
    "$(venv_bin)" \
    "$HOME/.cargo/bin/codex-stats"
  if have uv; then
    local uv_bin
    uv_bin="$(uv tool dir --bin 2>/dev/null || true)"
    [ -n "$uv_bin" ] && printf '%s\n' "$uv_bin/codex-stats"
  fi
  if have python3; then
    local user_base
    user_base="$(python3 -m site --user-base 2>/dev/null || true)"
    [ -n "$user_base" ] && printf '%s\n' "$user_base/bin/codex-stats"
  fi
}

supports_calculate() {
  "$1" --help 2>/dev/null | grep -q -- '--calculate-total'
}

# Print the first runnable codex-stats. With --prefer-calculate, prefer a copy
# that has the total-only flow but still fall back to any newer dashboard build.
find_codex_stats() {
  local prefer="${1:-}" fallback="" path
  if have codex-stats; then
    path="$(command -v codex-stats)"
    if [ "$prefer" != "--prefer-calculate" ] || supports_calculate "$path"; then
      printf '%s\n' "$path"
      return 0
    fi
    fallback="$path"
  fi
  while IFS= read -r path; do
    [ -n "$path" ] || continue
    [ -x "$path" ] || continue
    if [ "$prefer" != "--prefer-calculate" ] || supports_calculate "$path"; then
      printf '%s\n' "$path"
      return 0
    fi
    [ -n "$fallback" ] || fallback="$path"
  done < <(candidate_paths)
  if [ -n "$fallback" ]; then
    printf '%s\n' "$fallback"
    return 0
  fi
  return 1
}

install_codex_stats() {
  if have pipx; then
    say "installing with pipx"
    pipx install --force codex-stats
  elif have uv; then
    say "installing with uv"
    uv tool install --force codex-stats
  elif have python3; then
    local venv
    venv="${XDG_DATA_HOME:-$HOME/.local/share}/codex-stats/venv"
    say "installing into $venv"
    python3 -m venv "$venv"
    "$venv/bin/python" -m pip install --quiet --upgrade pip || true
    "$venv/bin/python" -m pip install --quiet --upgrade codex-stats
  else
    say "Python 3.11+, pipx, or uv is required to install codex-stats."
    say "Install one of them, then run this command again."
    exit 1
  fi
}

ensure_codex_stats() {
  local prefer="${1:-}" bin=""
  if [ -z "${CODEX_STATS_FORCE_INSTALL:-}" ]; then
    bin="$(find_codex_stats "$prefer" || true)"
  fi
  if [ -z "$bin" ]; then
    install_codex_stats
    bin="$(find_codex_stats "$prefer" || true)"
  fi
  if [ -z "$bin" ]; then
    say "codex-stats installed, but the command could not be found."
    say "Add your user bin directory to PATH and try again."
    exit 1
  fi
  printf '%s\n' "$bin"
}

BIN="$(ensure_codex_stats --prefer-calculate)"
say "using $BIN"
export CODEX_STATS_ENABLE_LEADERBOARD=1
if supports_calculate "$BIN"; then
  exec "$BIN" --calculate-total
fi
say "this build has no total-only mode, so the full dashboard is opening instead."
say "click Token Wrapped there, then Submit to Leaderboard."
exec "$BIN"
