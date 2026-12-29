# Atribuições e licenças de terceiros

O Expert Flow é distribuído sob MIT OR Apache-2.0, à escolha de quem usa ([LICENSE-MIT](LICENSE-MIT) ou [LICENSE-APACHE](LICENSE-APACHE)), © 2026 Adolpho Neto (LogisticaExpert). Este arquivo registra o que vem de terceiros, sob qual licença e de onde.

Versões conferidas no `package-lock.json` da v0.13.0, em 2026-12-29. Ao adicionar, remover ou atualizar uma dependência de produção, atualize este arquivo.

## Dependências de produção diretas

| Pacote | Versão | Licença | Aviso de direitos autorais | Origem |
|---|---|---|---|---|
| `next` | 15.5.29 | MIT | Copyright (c) 2025 Vercel, Inc. | <https://nextjs.org> |
| `react` | 19.3.1 | MIT | Copyright (c) Meta Platforms, Inc. and affiliates | <https://react.dev> |
| `react-dom` | 19.3.1 | MIT | Copyright (c) Meta Platforms, Inc. and affiliates | <https://react.dev> |
| `reactflow` | 11.11.4 | MIT | Copyright (c) 2019-2023 webkid GmbH | <https://reactflow.dev> |
| `zustand` | 5.0.16 | MIT | Copyright (c) 2019 Paul Henschel | <https://github.com/pmndrs/zustand> |
| `lucide-react` | 0.460.0 | ISC | Copyright (c) Lucide Contributors 2022; partes de Feather (MIT), Copyright (c) Cole Bemis 2013-2022 | <https://lucide.dev> |
| `@fontsource-variable/inter` | 5.3.0 | OFL-1.1 | Copyright 2016 The Inter Project Authors | <https://fontsource.org/fonts/inter> |

## Dependências de produção indiretas

| Pacotes | Licença |
|---|---|
| `@reactflow/background`, `controls`, `core`, `minimap`, `node-resizer`, `node-toolbar`; `zustand` 4.x; `@types/d3*`, `@types/geojson`, `@types/react`; `classcat`, `csstype`, `use-sync-external-store`, `scheduler`; `@next/env`, `@next/swc-*`, `styled-jsx`, `client-only`, `postcss`, `nanoid` | MIT |
| `d3-color`, `d3-dispatch`, `d3-drag`, `d3-interpolate`, `d3-selection`, `d3-timer`, `d3-transition`, `d3-zoom`; `picocolors`, `semver` | ISC |
| `d3-ease`, `source-map-js` | BSD-3-Clause |
| `@swc/helpers`; `sharp`, `@img/sharp-*`, `detect-libc` (opcionais) | Apache-2.0 |
| `tslib` | 0BSD |
| `@img/colour` (opcional), `@emnapi/runtime` (opcional) | MIT |
| `caniuse-lite` (dados de compatibilidade de navegadores, usados no build) | CC-BY-4.0, <https://github.com/browserslist/caniuse-lite> |
| `@img/sharp-libvips-*` e binários `@img/sharp-win32-*` / `sharp-wasm32` (opcionais) | LGPL-3.0-or-later (em alguns, combinada com Apache-2.0 e MIT) |

O `sharp` e a biblioteca `libvips` são instalados opcionalmente pelo Next.js para otimizar imagens no servidor. Não são alterados nem copiados para o repositório, e o app não os envia ao navegador. Quem redistribuir `node_modules` ou uma imagem de servidor deve cumprir os termos da LGPL desses binários.

## Código embutido nos arquivos gerados

Não são dependências listadas no `package-lock.json` como de produção, mas o build coloca parte do código deles no que vai para o navegador. Conferido no JavaScript e no CSS gerados pela v0.13.0.

| Componente | Como chega | Licença | Aviso de direitos autorais | Origem |
|---|---|---|---|---|
| `core-js` 3.38.1 | Polyfills embutidos pelo Next.js | MIT | Copyright (c) 2014-2024 Denis Pushkarev | <https://github.com/zloirock/core-js> |
| `path-to-regexp` | Embutido no Next.js (`next/dist/compiled`) | MIT | Copyright (c) 2014 Blake Embrey | <https://github.com/pillarjs/path-to-regexp> |
| `process` | Embutido no Next.js (`next/dist/compiled`) | MIT | Copyright (c) 2013 Roman Shtylman | <https://github.com/defunctzombie/node-process> |
| `tailwindcss` 3.4.19 | Estilos-base incluídos no CSS | MIT | Copyright (c) Tailwind Labs, Inc. | <https://tailwindcss.com> |

O texto da licença do `core-js` está em [docs/licencas/core-js-LICENSE.txt](docs/licencas/core-js-LICENSE.txt), porque o pacote não é instalado em `node_modules`.

## Fonte Inter

- **Origem:** projeto Inter (<https://github.com/rsms/inter>), empacotado pelo Fontsource (`@fontsource-variable/inter`).
- **Licença:** SIL Open Font License 1.1 (<https://openfontlicense.org>).
- **Uso:** importada em `src/app/layout.tsx`; o build copia os arquivos `.woff2` para o site, sem modificação. Nada é carregado de servidores externos.
- **Condições:** a fonte pode ser embutida e redistribuída junto com software, mas não pode ser vendida sozinha, continua sob a OFL e cada cópia precisa levar o aviso de direitos autorais e o texto da licença. O texto completo está em `node_modules/@fontsource-variable/inter/LICENSE` e deve acompanhar os pacotes distribuídos.

## Logos e imagens

| Item | Origem | Situação |
|---|---|---|
| `public/marca/logo-le-oficial.png` | Marca oficial LogisticaExpert, do próprio mantenedor | A marca identifica o autor. A licença do projeto (MIT OR Apache-2.0) cobre o código, mas não concede direito de usar o nome ou o logo para sugerir vínculo ou endosso |
| `src/app/icon.png`, `src/app/apple-icon.png` | Ícones do próprio projeto | Mesma condição da marca acima |
| Logos de sistemas (ERP, WMS etc.) | Enviados por quem usa o app | O repositório **não inclui** logo de nenhum fornecedor. Os modelos prontos mostram só a inicial do nome. A imagem enviada fica no navegador e nos arquivos que a própria pessoa exportar; cabe a ela ter direito de usá-la |
| Ícones da interface | `lucide-react` | ISC (tabela acima) |

Nomes de produtos e empresas citados pertencem aos seus donos.

## Compatibilidade com a licença dupla (MIT OR Apache-2.0)

- MIT, ISC, BSD-3-Clause e 0BSD são permissivas e compatíveis: basta manter os avisos.
- Apache-2.0 é compatível para uso como dependência: mantém os seus próprios termos, avisos e a concessão de patentes.
- OFL-1.1 vale só para a fonte, que continua sob a OFL. Não muda a licença do código.
- CC-BY-4.0 (`caniuse-lite`) pede atribuição, registrada acima.
- LGPL-3.0 (`libvips`) aparece apenas em binários opcionais, ligados dinamicamente e não modificados. Não muda a licença do código do Expert Flow.

Com essas condições, as dependências são compatíveis com a distribuição do Expert Flow sob MIT OR Apache-2.0. Este inventário é um levantamento técnico, não um parecer jurídico.

## Textos das licenças

Cada dependência instalada traz o seu texto em `node_modules/<pacote>/` depois de `npm ci`; `@next/env` usa o do `next`, e `client-only`, o do `react`. Os pacotes distribuídos levam os textos em `licencas/`, conforme [docs/notas-release-v0.14.0.md](docs/notas-release-v0.14.0.md).
