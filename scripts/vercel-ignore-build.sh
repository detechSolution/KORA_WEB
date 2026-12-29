#!/bin/sh
# Vercel ignore command: exit 1 to build, exit 0 to skip.
# main deploys only when the commit message contains prod-build.
# dev deploys only when the commit message contains dev-build.
# Any other branch gets a test link only when the commit message contains branch-build.

ref="$VERCEL_GIT_COMMIT_REF"
msg="$VERCEL_GIT_COMMIT_MESSAGE"

echo "Branch: $ref"
echo "Commit: $msg"

if [ "$ref" = "main" ] && printf '%s' "$msg" | grep -q 'prod-build'; then
  echo "Building production."
  exit 1
fi

if [ "$ref" = "dev" ] && printf '%s' "$msg" | grep -q 'dev-build'; then
  echo "Building dev."
  exit 1
fi

if [ "$ref" != "main" ] && [ "$ref" != "dev" ] && printf '%s' "$msg" | grep -q 'branch-build'; then
  echo "Building a test link for this branch."
  exit 1
fi

echo "Skipping build. Include prod-build on main, dev-build on dev or branch-build on another branch to deploy."
exit 0
