#!/bin/sh
set -eu

# O Next reescreve tsconfig.json e next-env.d.ts ao mudar de diretório de saída.
# Compile em uma cópia e publique apenas o build usado pelo Playwright.
pasta=$(mktemp -d .next-e2e-build.XXXXXX)
trap 'rm -rf "$pasta"' EXIT
cp -R src public package.json tsconfig.json next-env.d.ts next.config.ts \
  postcss.config.js tailwind.config.js eslint.config.mjs "$pasta/"
ln -s "$PWD/node_modules" "$pasta/node_modules"
NEXT_DIST_DIR=.next-e2e next build "$pasta"
if [ -d .next-e2e ]; then
  mv .next-e2e "$pasta/anterior"
fi
mv "$pasta/.next-e2e" .next-e2e
