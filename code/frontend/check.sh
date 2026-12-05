#!/bin/sh
set -eu
npm run check:architecture
npm run check:translations
npm run check:ui-contracts
npm run lint
npm run build
