#!/usr/bin/env bash
# Legacy alias for the dashboard runner.
#
#   curl -fsSL https://codex-stats-leaderboard.vercel.app/wrapped.sh | bash
set -euo pipefail

URL="https://codex-stats-leaderboard.vercel.app/run.sh"
printf 'codex-stats: wrapped.sh now runs the dashboard runner; choose Token Wrapped in the toolbar.\n' >&2
script="$(curl -fsSL "$URL")"
exec bash -c "$script"
