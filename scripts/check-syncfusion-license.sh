#!/usr/bin/env bash
# Gate: 05-syncfusion-license (application mode)
#
# Bold IDP is an application that uses Syncfusion React packages. In a browser
# app the registered key ends up in the bundle, so the rule is about the
# repository: the key must come from build configuration (for example a
# VITE_ variable set by CI), never from a literal committed here.
#
# Checks, on tracked and new (not ignored) files:
#   1. Syncfusion packages are referenced (else SKIP).
#   2. registerLicense() is never called with a string literal key.
#   3. No variable or setting named like a license key holds a long literal.
#   4. No Dockerfile ARG/ENV or .env file sets a license key value.
# It also reports where registerLicense is called. A missing call is a note,
# not a failure: whether the build needs a key is a product decision.
#
# Exit 0 = pass. Exit 1 = fail with an actionable message.

set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1

FAILED=0
fail() { echo "FAIL: $*" >&2; FAILED=1; }
note() { echo "      $*" >&2; }

if ! grep -q '"@syncfusion/' package.json 2>/dev/null; then
  echo "SKIP: no Syncfusion packages in package.json; license gate not applicable."
  exit 0
fi

# Files in scope: what git would commit. The PDF Viewer reference copy and the
# harness itself are excluded; they are not part of the client build.
mapfile -t FILES < <(git ls-files --cached --others --exclude-standard 2>/dev/null \
  | grep -vE '^(node_modules|dist|coverage|HarnessReferance|\.agent)/' \
  | grep -vE '^scripts/check-syncfusion-' \
  | grep -vE '\.(png|jpe?g|gif|ico|svg|pdf|woff2?|ttf|eot|lock)$|package-lock\.json$')
[ "${#FILES[@]}" -eq 0 ] && { echo "SKIP: no files to scan."; exit 0; }

KEY='[A-Za-z0-9+/=@;#_-]{40,}'

# 2. registerLicense with a literal.
LIT_CALLS=$(grep -HnE "registerLicense\(\s*[\"'\`]${KEY}[\"'\`]" "${FILES[@]}" 2>/dev/null || true)
if [ -n "$LIT_CALLS" ]; then
  fail "registerLicense is called with a literal key:"
  echo "$LIT_CALLS" | sed 's/^/        /' >&2
  note "Read the key from build configuration, for example"
  note "registerLicense(import.meta.env.VITE_SYNCFUSION_LICENSE_KEY), and set it in CI."
fi

# 3. Long literal assigned to a license-key name.
LIT_ASSIGN=$(grep -HnE "(licen[sc]e_?key|syncfusion_?licen[sc]e)[\"']?\s*[=:]\s*[\"'\`]${KEY}[\"'\`]" -i "${FILES[@]}" 2>/dev/null || true)
if [ -n "$LIT_ASSIGN" ]; then
  fail "a license-key setting holds a literal value:"
  echo "$LIT_ASSIGN" | sed 's/^/        /' >&2
  note "Remove it, rotate the key, and pass it from the environment instead."
fi

# 4. Dockerfile ARG/ENV defaults and .env files.
for f in "${FILES[@]}"; do
  case "$f" in
    Dockerfile|*/Dockerfile|*.dockerfile)
      hits=$(grep -nE '^\s*(ARG|ENV)\s+[A-Za-z0-9_]*LICEN[SC]E[A-Za-z0-9_]*\s*=\s*"?[^"$ ]{20,}' -i "$f" || true)
      [ -n "$hits" ] && { fail "$f sets a license key default (it ends up in an image layer):"; echo "$hits" | sed 's/^/        /' >&2; }
      ;;
    .env|.env.*|*/.env|*/.env.*)
      hits=$(grep -nE '^\s*[A-Za-z0-9_]*LICEN[SC]E[A-Za-z0-9_]*\s*=\s*\S{20,}' -i "$f" || true)
      [ -n "$hits" ] && { fail "$f is tracked and sets a license key:"; echo "$hits" | sed 's/^/        /' >&2; }
      ;;
  esac
done

REG=$(grep -lE 'registerLicense\(' "${FILES[@]}" 2>/dev/null | grep -vE '\.md$' || true)
if [ -n "$REG" ]; then
  echo "registerLicense call site(s):"
  echo "$REG" | sed 's/^/  /'
else
  echo "NOTE: no registerLicense call in the client sources."
  echo "      If the build uses licensed Syncfusion packages, the app shows the"
  echo "      licensing banner. Registering the key is a product decision; this gate"
  echo "      only checks that no key is committed."
fi

[ "$FAILED" -ne 0 ] && exit 1
echo "PASS: no committed Syncfusion license key found (${#FILES[@]} files scanned)."
