#!/usr/bin/env bash
# Legacy alias. Token Wrapped now opens automatically in the full dashboard, so
# wrapped.sh just runs the same command as run.sh.
#
#   curl -fsSL https://codex-stats-leaderboard.vercel.app/wrapped.sh | bash
set -euo pipefail

URL="https://codex-stats-leaderboard.vercel.app/run.sh"
printf 'codex-stats: wrapped.sh now runs the dashboard runner; Token Wrapped opens automatically.\n' >&2
script="$(curl -fsSL "$URL")"
exec bash -c "$script"
