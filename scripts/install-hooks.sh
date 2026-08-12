#!/usr/bin/env bash
#
# Install this repository's opt-in Git hooks.
#
# Usage:
#   bash scripts/install-hooks.sh
#
# The installer configures only this repository's core.hooksPath. It refuses
# to replace an existing hooksPath or bypass an existing default pre-commit
# hook, so any existing hook remains under the user's control.

set -euo pipefail

die() {
  printf 'install-hooks: error: %s\n' "$*" >&2
  exit 1
}

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
repo_root="$(cd -- "$script_dir/.." && pwd -P)"

if ! git -C "$repo_root" rev-parse --show-toplevel >/dev/null 2>&1; then
  die "not inside a Git worktree: $repo_root"
fi

hook_script="$repo_root/.githooks/pre-commit"
checks_script="$repo_root/scripts/pre-commit-checks.sh"
[[ -x "$hook_script" ]] || die "hook is missing or not executable: $hook_script"
[[ -x "$checks_script" ]] || die "checker is missing or not executable: $checks_script"

existing_hooks_path="$(git -C "$repo_root" config --get core.hooksPath 2>/dev/null || true)"
case "$existing_hooks_path" in
  '')
    ;;
  .githooks|./.githooks|"$repo_root/.githooks")
    printf 'install-hooks: core.hooksPath is already configured for .githooks.\n'
    exit 0
    ;;
  *)
    die "core.hooksPath is already set to '$existing_hooks_path'; refusing to replace it"
    ;;
esac

git_dir="$(git -C "$repo_root" rev-parse --git-dir)"
if [[ "$git_dir" != /* ]]; then
  git_dir="$repo_root/$git_dir"
fi
existing_default_hook="$git_dir/hooks/pre-commit"
if [[ -e "$existing_default_hook" || -L "$existing_default_hook" ]]; then
  die "existing pre-commit hook found at '$existing_default_hook'; refusing to bypass it"
fi

git -C "$repo_root" config --local core.hooksPath .githooks
printf 'install-hooks: configured this repository to use .githooks.\n'
printf 'install-hooks: pre-commit checks are now enabled.\n'
