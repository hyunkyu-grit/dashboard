#!/usr/bin/env bash
# FIA-Gate lane commit — writes a commit on refs/heads/side/fia-gate WITHOUT
# touching the repo HEAD, the repo index, or any path outside side/fia_gate/.
#
# Why plumbing instead of `git checkout -b`: argus' `master` is still unborn
# (zero commits) and holds 13 untracked paths from other sessions.  A normal
# `git checkout -b side/fia-gate` would move the symbolic HEAD off `master`
# and leave the repo on this lane's branch for whoever opens it next — a
# change outside side/fia_gate/.  A scratch index + commit-tree leaves HEAD,
# the index and every other path byte-identical.
#
# usage:  tools/lane_commit.sh "S0 — inventory"                 (stages the whole lane)
#         tools/lane_commit.sh "S1 — config" regime_config.yaml  (stages only these,
#                                                                 lane-relative paths)
#
# The selective form exists because the regime config must land in a commit of its
# own, ahead of any S3/S4 result commit — `tests/test_config_frozen.py` reads the
# git log to check that order.
set -euo pipefail

MSG="${1:?commit message required}"
shift || true
BRANCH="refs/heads/side/fia-gate"
REPO="$(cd "$(dirname "$0")/../../.." && pwd)"
cd "$REPO"

LANE="side/fia_gate"
IDX="$REPO/.git/fia-gate.index"

# Scratch index. A new commit must carry the parent's whole tree plus this
# change, so seed the index from the parent when there is one, then stage.
rm -f "$IDX"
export GIT_INDEX_FILE="$IDX"
if PARENT_SEED="$(git rev-parse --verify --quiet "$BRANCH")"; then
  git read-tree "$PARENT_SEED"
fi
# `-f` because the repo's root .gitignore has `out/` in it — a Next.js build-output
# rule (`apps/web/measure/out/`, `.next/`) that silently swallowed this lane's
# RESULTS directory. The first S0 commit went in without out/*.csv and the skip
# message in test_config_frozen.py is what caught it. Research outputs under
# side/fia_gate/out/ are deliverables, not build artefacts, so force them in.
# __pycache__/ and .pytest_cache/ stay ignored (not forced, not listed).
if [ "$#" -gt 0 ]; then
  for p in "$@"; do
    git add -Af -- "$LANE/$p"
  done
else
  git add -Af -- "$LANE"
fi

# Re-exclude the genuinely disposable things that -f would otherwise pull in.
#
# This used to ENUMERATE the cache directories: __pycache__, .pytest_cache,
# tests/__pycache__.  That list did not have tools/__pycache__ in it, and the
# moment a test imported a module out of tools/ (R1's contract test loads
# run_gate and regime_power with importlib) four .pyc blobs went into commit
# fd474a4.  A guard that enumerates places only defends the places someone
# thought of -- so match by NAME anywhere under the lane instead, and apply it
# to the selective form too, which never had the exclusion at all.
git ls-files --cached -z -- "$LANE" \
  | tr '\0' '\n' \
  | grep -E '(^|/)(__pycache__|\.pytest_cache)/' \
  | tr '\n' '\0' \
  | xargs -0 -r git rm --cached -q --ignore-unmatch -- 2>/dev/null || true
git rm -r --cached -q --ignore-unmatch -- \
  "$LANE/audit" "$LANE/audit_lit" 2>/dev/null || true

TREE="$(git write-tree)"
if PARENT="$(git rev-parse --verify --quiet "$BRANCH")"; then
  COMMIT="$(git commit-tree "$TREE" -p "$PARENT" -m "$MSG")"
else
  COMMIT="$(git commit-tree "$TREE" -m "$MSG")"
fi
git update-ref "$BRANCH" "$COMMIT"
unset GIT_INDEX_FILE
rm -f "$IDX"

echo "committed $(git rev-parse --short "$BRANCH")  $MSG"
# Guard: the branch must never contain a path outside the lane.
OUTSIDE="$(git ls-tree -r --name-only "$BRANCH" | grep -v "^${LANE}/" || true)"
if [ -n "$OUTSIDE" ]; then
  echo "FATAL: branch carries paths outside ${LANE}/:" >&2
  echo "$OUTSIDE" >&2
  exit 1
fi
# Guard: HEAD must still be the untouched unborn master.
HEADREF="$(git symbolic-ref HEAD)"
if [ "$HEADREF" != "refs/heads/master" ]; then
  echo "FATAL: HEAD moved to $HEADREF" >&2
  exit 1
fi
