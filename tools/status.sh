#!/usr/bin/env bash
# Writes site/status.json: the latest finished CI run of every project the page shows.
# The page is the single list of projects: this script reads the names from it.
# Needs the GitHub CLI (gh) and jq.
set -euo pipefail
cd "$(dirname "$0")/.."

page=site/index.html
owner=$(grep -o 'https://github.com/[^/"]*' "$page" | head -1 | cut -d/ -f4)
not_tests='["deploy","pages-build-deployment"]'   # workflow names that are not test runs

out='{}'
for repo in $(grep -o 'data-ci="[^"]*"' "$page" | cut -d'"' -f2 | sort -u); do
  one=$(gh api "repos/$owner/$repo/actions/runs?status=completed&event=push&per_page=20" \
    --jq "[.workflow_runs[] | select(.name as \$n | $not_tests | index(\$n) | not)][0] | {state: .conclusion, at: .updated_at}" 2>/dev/null || true)
  [ -n "$one" ] || one=null
  out=$(jq -c --arg r "$repo" --argjson v "$one" 'if $v == null or $v.state == null then . else .[$r] = $v end' <<<"$out")
done

jq -c --arg t "$(date -u +%Y-%m-%dT%H:%M:%SZ)" '{checked: $t, repos: .}' <<<"$out" > site/status.json
cat site/status.json
