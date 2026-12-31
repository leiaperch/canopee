cd "$(dirname "$0")" || exit 1; [ $# = 0 ] && set -- $(python3 -c "import json;print(*json.load(open('animals.json')))")
for i in 0 1 2 3; do L=""; k=0; for a in "$@"; do [ $((k%4)) = $i ] && L="$L $a"; k=$((k+1)); done; [ -n "$L" ] && (${PY:-bv/bin/python} ${S:-norm.py} $L 2>&1 | grep -E '^(OK|ERR)|Error' | cut -c1-${W:-60}) & done; wait
