#!/usr/bin/env bash
# codex-stats full dashboard runner.
#
#   curl -fsSL https://codex-stats-leaderboard.vercel.app/run.sh | bash
#
# Installs codex-stats if needed, then opens the full browser dashboard with
# "Submit to Leaderboard" enabled. Nothing is published until you type a name
# and click Publish in the dialog.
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

# Print the first runnable codex-stats found on PATH or in the usual install
# locations. The dashboard exists in every current build.
find_codex_stats() {
  local path
  if have codex-stats; then
    command -v codex-stats
    return 0
  fi
  while IFS= read -r path; do
    [ -n "$path" ] || continue
    [ -x "$path" ] || continue
    printf '%s\n' "$path"
    return 0
  done < <(candidate_paths)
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
  local bin=""
  if [ -z "${CODEX_STATS_FORCE_INSTALL:-}" ]; then
    bin="$(find_codex_stats || true)"
  fi
  if [ -z "$bin" ]; then
    install_codex_stats
    bin="$(find_codex_stats || true)"
  fi
  if [ -z "$bin" ]; then
    say "codex-stats installed, but the command could not be found."
    say "Add your user bin directory to PATH and try again."
    exit 1
  fi
  printf '%s\n' "$bin"
}

BIN="$(ensure_codex_stats)"
say "using $BIN"
export CODEX_STATS_ENABLE_LEADERBOARD=1
exec "$BIN"
