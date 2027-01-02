#!/usr/bin/env bash
# Runs the tests of the checkout it is started in and writes down how much of the code they run, for the quality report on a pull
# request (.github/workflows/ci.yml):
#   coverage.sh game     the Node tests: game.info, and node-tools.info for the tools that they load
#   coverage.sh tools    after that the Python tests: tools.info, both together
set -euo pipefail

case "${1:-}" in
  game)
    if [ -f tools/maps.mjs ]; then node tools/maps.mjs; fi # what `npm test` does by itself
    node --test --experimental-test-coverage --test-coverage-include='src/**' --test-coverage-include='cities/**' \
      --test-coverage-include='tools/**' --test-reporter=lcov --test-reporter-destination=lcov.info \
      --test-reporter=dot --test-reporter-destination=stdout tests/*.test.mjs
    awk 'BEGIN { RS = ORS = "end_of_record\n" } NF { print > (/SF:(cities\/[^\/\n]+\/)?tools\// ? "node-tools.info" : "game.info") }' lcov.info ;;
  tools)
    export COVERAGE_RCFILE="$PWD/tools/pyproject.toml" COVERAGE_PROCESS_START="$PWD/tools/pyproject.toml" COVERAGE_FILE="$PWD/.coverage"
    coverage() { uv run --project tools --locked --group lidar --with coverage==7.18.1 coverage "$@"; }
    coverage run -m pytest -q -c tools/pyproject.toml tools
    coverage combine -q
    coverage lcov -q -o python-tools.info
    cat python-tools.info node-tools.info > tools.info ;;
  *) echo "usage: coverage.sh game|tools" >&2; exit 2 ;;
esac
