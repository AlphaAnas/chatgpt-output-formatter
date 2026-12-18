#!/usr/bin/env bash
# Runs the formatter tests and saves the results.
#
# Usage (from any folder):
#   ./run-tests.sh           run all tests once
#   ./run-tests.sh --watch   run again on every file change
#
# Results:
#   tests/output/test-report.xml   test results (JUnit format), with date and time
#   tests/output/*.html            formatted output of each sample, open in a browser

set -euo pipefail
cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  echo "node_modules not found. Running npm install..."
  npm install
fi

if [ "${1:-}" = "--watch" ]; then
  npm run test:watch
else
  npm run test:report
  echo
  echo "Report:  $(pwd)/tests/output/test-report.xml"
  echo "Samples: $(pwd)/tests/output/*.html"
fi
