#!/usr/bin/env bash
# Smoke tests for fractals: bad arguments must print usage and fail, and each
# fractal must open and draw on a virtual display without crashing.
# Usage: scripts/test.sh ./fractals    (render tests need Xvfb; skipped if absent)
set -uo pipefail
BIN="${1:-./fractals}"
pass=0
fail=0
ok()  { printf '  \033[32mPASS\033[0m %s\n' "$1"; pass=$((pass + 1)); }
bad() { printf '  \033[31mFAIL\033[0m %s\n' "$1"; fail=$((fail + 1)); }

expect_usage() {
	local name="$1"
	shift
	local out code
	out=$("$BIN" "$@" 2>&1)
	code=$?
	if [[ $code -ne 0 && "$out" == *"Usage:"* ]]; then ok "$name"; else bad "$name (exit $code)"; fi
}

renders() {
	local app
	DISPLAY="$DISP" "$BIN" "$@" &
	app=$!
	sleep 1.5
	if kill -0 "$app" 2> /dev/null; then
		ok "$* draws and stays open"
		kill "$app"
	else
		bad "$* exited early"
	fi
	wait "$app" 2> /dev/null
}

echo "Arguments"
expect_usage "no arguments"
expect_usage "unknown fractal"        Sierpinski
expect_usage "lowercase name"         mandelbrot
expect_usage "Julia without constant" Julia
expect_usage "Julia with one value"   Julia 0.3
expect_usage "Julia with non-number"  Julia 0.3 abc

echo "No display"
out=$(env -u DISPLAY timeout 5 "$BIN" Mandelbrot 2>&1)
code=$?
if [[ $code -eq 1 && "$out" == *"cannot open display"* ]]; then
	ok "fails cleanly without DISPLAY"
else
	bad "fails cleanly without DISPLAY (exit $code: $out)"
fi

echo "Rendering (headless)"
if ! command -v Xvfb > /dev/null; then
	echo "  skipped: Xvfb not installed (run 'make docker')"
else
	DISP=":$((RANDOM % 500 + 100))"
	Xvfb "$DISP" -screen 0 1000x1000x24 -nolisten tcp > /dev/null 2>&1 &
	XVFB=$!
	trap 'kill $XVFB 2> /dev/null' EXIT
	sleep 1
	renders Mandelbrot
	renders Julia -0.8 0.156
	renders "Burning Ship"
fi

echo
echo "$pass passed, $fail failed"
[[ $fail -eq 0 ]]
