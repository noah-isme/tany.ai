#!/usr/bin/env bash
#
# Run the fast, staged-file-aware checks used by .githooks/pre-commit.
#
# Usage:
#   bash scripts/pre-commit-checks.sh
#
# The script never installs dependencies. If a local tool or dependency is
# missing, it fails with instructions for the developer to install it.

set -euo pipefail

die() {
  printf 'pre-commit: error: %s\n' "$*" >&2
  exit 1
}

if ! repo_root="$(git rev-parse --show-toplevel 2>/dev/null)"; then
  die 'unable to locate the repository root'
fi
cd -- "$repo_root"

staged_list="$(mktemp "${TMPDIR:-/tmp}/tanyai-pre-commit.XXXXXX")" \
  || die 'unable to create a temporary file for the staged file list'
trap 'rm -f -- "$staged_list"' EXIT

if ! git diff --cached --name-only -z --diff-filter=ACMR >"$staged_list"; then
  die 'unable to read the staged file list'
fi

go_files=()
frontend_changed=false

# Read NUL-delimited paths so spaces, tabs, and other ordinary filename
# characters never cause a staged file to be split or interpreted as a glob.
while IFS= read -r -d '' path; do
  case "$path" in
    *.go)
      go_files+=("$path")
      ;;
  esac

  # ESLint and TypeScript are project-wide checks, but only run when a
  # frontend source/config/dependency file can affect their result.
  case "$path" in
    frontend/*)
      case "$path" in
        *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs|\
        frontend/package.json|frontend/package-lock.json|frontend/tsconfig.json)
          frontend_changed=true
          ;;
      esac
      ;;
  esac
done <"$staged_list"

if (( ${#go_files[@]} == 0 )) && [[ "$frontend_changed" != true ]]; then
  printf '%s\n' 'pre-commit: no staged Go or relevant frontend files; checks skipped.'
  exit 0
fi

if (( ${#go_files[@]} > 0 )); then
  command -v gofmt >/dev/null 2>&1 \
    || die 'gofmt is required for staged Go files; install Go locally and retry'
  command -v go >/dev/null 2>&1 \
    || die 'go is required to test staged Go files; install Go locally and retry'
  [[ -f "$repo_root/backend/go.mod" ]] \
    || die 'backend/go.mod is missing; cannot determine the Go module to test'

  go_packages=()
  declare -A seen_go_packages=()
  for path in "${go_files[@]}"; do
    case "$path" in
      backend/*.go)
        package_dir="${path%/*}"
        if [[ "$package_dir" == backend ]]; then
          package_arg='.'
        else
          package_arg="./${package_dir#backend/}"
        fi
        ;;
      *)
        die "staged Go file is outside the backend module: $path"
        ;;
    esac

    if [[ -z "${seen_go_packages[$package_arg]+present}" ]]; then
      seen_go_packages["$package_arg"]=1
      go_packages+=("$package_arg")
    fi
  done

  if ! format_output="$(gofmt -l -- "${go_files[@]}")"; then
    die 'gofmt could not inspect one or more staged Go files'
  fi
  if [[ -n "$format_output" ]]; then
    printf '%s\n' 'pre-commit: Go files need formatting:' >&2
    while IFS= read -r formatted_path; do
      [[ -n "$formatted_path" ]] && printf '  %s\n' "$formatted_path" >&2
    done <<<"$format_output"
    die 'run gofmt on the listed files before committing'
  fi

  printf 'pre-commit: gofmt passed for %d Go file(s).\n' "${#go_files[@]}"
  printf 'pre-commit: testing changed Go package(s): %s\n' "${go_packages[*]}"
  # Keep the hook offline and prevent Go from rewriting module metadata.
  # Developers with an uncached module will get Go's normal, actionable error.
  (
    cd -- "$repo_root/backend"
    GOTOOLCHAIN=local GOPROXY=off go test -mod=readonly "${go_packages[@]}"
  )
fi

if [[ "$frontend_changed" == true ]]; then
  frontend_dir="$repo_root/frontend"
  eslint_bin="$frontend_dir/node_modules/.bin/eslint"
  tsc_bin="$frontend_dir/node_modules/.bin/tsc"

  command -v node >/dev/null 2>&1 \
    || die 'node is required for frontend checks; install Node.js locally and retry'
  [[ -x "$eslint_bin" ]] \
    || die "local ESLint is missing at $eslint_bin; run npm ci in frontend and retry (no install was attempted)"
  [[ -x "$tsc_bin" ]] \
    || die "local TypeScript is missing at $tsc_bin; run npm ci in frontend and retry (no install was attempted)"

  printf '%s\n' 'pre-commit: running frontend ESLint.'
  (
    cd -- "$frontend_dir"
    "$eslint_bin" .
  )

  printf '%s\n' 'pre-commit: running frontend TypeScript check.'
  (
    cd -- "$frontend_dir"
    "$tsc_bin" --noEmit
  )
fi

printf '%s\n' 'pre-commit: all applicable checks passed.'
