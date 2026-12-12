#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
PERCH_THEME=dark PERCH_GEOMETRY=1 PERCH_SCREEN=appearance PERCH_GEOMETRY_MS=3500 \
  crust test scripts/geometry-audit/cell.ts --config crust.probe.config.ts --seconds 120