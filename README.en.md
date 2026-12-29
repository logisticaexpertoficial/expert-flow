# Expert Flow

Português (Brasil): [README.md](README.md)

[![CI](https://github.com/logisticaexpertoficial/expert-flow/actions/workflows/ci.yml/badge.svg)](https://github.com/logisticaexpertoficial/expert-flow/actions/workflows/ci.yml)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-blue.svg)](#license)

A consulting tool for drawing processes, calculating costs and comparing the **Current** scenario (**Atual**) with the **Proposed** one (**Proposto**). The interface is available in Brazilian Portuguese (the default) and in English, and amounts are in Brazilian reais (BRL). Everything stays in the browser, in IndexedDB, with no backend and no login.

It was born in logistics, but it works for any process with people, systems and costs.

**Demo:** https://flow.logisticaexpert.com.br

> On-screen labels are quoted below in Portuguese, the default language, with an English translation next to them. To see the interface in English, use the [language selector](#interface-language). The linked documentation is in Portuguese.

## Contents

- [The problem](#the-problem)
- [Screens and shortcuts](#screens-and-shortcuts)
- [Interface language](#interface-language)
- [User guides](#user-guides)
- [Features](#features)
- [Privacy: local-first](#privacy-local-first)
- [Backup and restore](#backup-and-restore)
- [Running it](#running-it)
- [Deploying to Vercel](#deploying-to-vercel)
- [Architecture and stack](#architecture-and-stack)
- [Tests](#tests)
- [Roadmap](#roadmap)
- [Contributing and security](#contributing-and-security)
- [License](#license)

## The problem

Mapping a warehouse process almost always starts with a visit, some notes, a spreadsheet and a diagram that nobody updates afterwards. The difficulty shows up in the question that decides the project: how much does it cost today, how much would it cost afterwards, and where does the difference come from?

Expert Flow puts the process diagram and the cost calculation in the same place, so the comparison between the current way and the proposed one is made with a method and with traceable numbers.

## Screens and shortcuts

| Route | What it is |
|---|---|
| `/` | Home page (landing page): introduction, ready-made templates and privacy. It does not load the editor or write any data. |
| `/app` | Full editor: clients, registries, diagram, table and Current × Proposed (Atual × Proposto). |
| `/relatorio` | Report to print or save as PDF. |
| `/compartilhar` | Read-only view of a link or `.obp` file. |

Editor shortcuts:

- `/app?modelo=<id>` opens a ready-made template as a sample client, for example `/app?modelo=expedicao` (shipping). A copy of the same template that has not been edited yet is reopened instead of duplicated. The [list of ids](docs/guias/visao-geral.md#atalhos-de-entrada) is in the guide.
- `/app?novo=1` opens a blank client.

No shortcut deletes or changes what is already saved.

On the home page, the first button depends on the browser: when there is saved data, **Continuar meu trabalho** (Continue my work, opens `/app`) appears next to **Explorar exemplo pronto** (Explore a ready-made example), with **Começar do zero** (Start from scratch) right below. With no saved data, **Explorar exemplo pronto** and **Começar do zero** appear.

## Interface language

Brazilian Portuguese is the default. To use English, click **EN** in the **PT | EN** selector, found at the top of the home page, at the end of the editor's side navigation (on phones, in the **Mais ações** (More actions) menu), in the report and in the shared view.

- **Saved choice**: your click is stored only in that browser and applies to every screen.
- **Detection**: with no saved choice, a browser set to English opens in English; any other language opens in Portuguese.
- **Currency**: amounts stay in Brazilian reais (BRL) in both languages, with no conversion.
- **Your data**: what you type and the contents of the ready-made templates are not translated.

## User guides

1. [Overview](docs/guias/visao-geral.md): concepts and screens.
2. [Getting started](docs/guias/primeiros-passos.md): from a template to the cost comparison.
3. [Backup and data](docs/guias/backup-e-dados.md): export, import, change address and recover.
4. [Report and sharing](docs/guias/relatorio-e-compartilhamento.md): templates, PDF, link and `.obp`.
5. [Troubleshooting](docs/guias/solucao-de-problemas.md).

## Features

- **Clients**: each client has its own job roles, systems, equipment and flows.
- **Roles and teams**: a registry of job roles with cost per hour.
- **Systems with logos**: optional monthly fee and cost per use.
- **Flow diagram**: Activity, Start, End, Decision, Subprocess and Phase; manual, system, hybrid or automatic activities.
- Horizontal **phases** (swimlanes) by area, role or system.
- **Subprocesses** that point to another flow of the same client.
- **Current × Proposed**: create the Proposed scenario from the Current one and compare costs, hours and differences per activity.
- **Automation opportunities**: a ranking of the activities with the most potential for analysis.
- **Client view**: consolidation of the flows and of the monthly total.
- **PDF report** for the client (print / save as PDF), with strategic, tactical, operational and custom templates, and configurable branding.
- **Sharing without amounts**: a read-only link or `.obp` file; by default, hourly rates (R$/h), monthly fees and costs are removed from the exported data.
- **Draft from text**: paste the process as a list or running text; decisions, times, frequencies, roles and rework ("volta ao passo 2", meaning "go back to step 2") become a diagram. The text is in Portuguese. It works offline.
- **Organize with AI (optional)**: connect your OpenRouter account to turn conversations and transcripts into steps. You see what will be sent and you check the result. See [docs/ia.md](docs/ia.md).
- **Flow templates** for the warehouse cycle (receiving, put-away, replenishment, picking, packing, shipping, cycle counting and returns), aligned with good warehousing practices.

## Privacy: local-first

The data stays only in the browser of the person using it (IndexedDB). There is no server and no login, and no data is sent anywhere, with one optional exception: if you connect the AI, the text you confirm is sent to OpenRouter. Back up often by exporting the JSON file. IndexedDB is separated by origin (scheme, domain and port): when you change address, export the backup at the old address and import it at the new one.

## Backup and restore

- **100% local storage.** Clients, registries and flows are kept in the browser's IndexedDB. There is no copy on a server.
- **Separation by origin.** `http` or `https`, domain and port define the origin; each one has its own data, as does each browser, profile and device.
- **Export.** In the client selector: **Exportar tudo (JSON)** (Export everything) or the **Exportar backup deste cliente** (Export this client's backup) icon.
- **Restore.** In the same menu: **Importar backup** (Import backup). Nothing is deleted; a repeated client comes in as a copy marked "(importado)" (imported).
- **Compatibility.** Backups from v0.3 onwards are accepted, as are v0.2 backups (converted on the spot) and the old v0.1 format. A file from a newer version of the app produces a warning.
- **Not in the backup.** Your branding and **Meus modelos** (My templates) are exported with **Exportar pacote** (Export package), under **Modelos por área** (Templates by area).

Step-by-step instructions and recovery are in [Backup and data](docs/guias/backup-e-dados.md); the file structure is in [docs/formato-obp.md](docs/formato-obp.md).

### File format

Backups and shared files are JSON. A backup is named `expert-flow-backup-AAAA-MM-DD.json` (`AAAA-MM-DD` is the date: year, month, day), and sharing uses `.obp` files or links. The input limit is 20 MB per file (and 20 MB after decompressing a link). The full description and the JSON Schemas are in [docs/formato-obp.md](docs/formato-obp.md).

## Running it

Requires Node.js >= 24 (`nvm use` reads `.nvmrc`).

```bash
npm ci
npm run dev        # http://localhost:3456
```

Production build with Node:

```bash
npm run build
npm start          # http://localhost:3456
```

Static build (HTML/CSS/JS in `out/`, for hosting without Node, such as Vercel):

```bash
NEXT_OUTPUT=export npm run build
```

On Vercel, the `vercel.json` at the root defines the static build (`NEXT_OUTPUT=export npm run build`, output `out/`), the clean routes `/app`, `/relatorio` and `/compartilhar`, and the security headers. In static mode Next does not send those headers; on another static server, configure them on the host. See [docs/producao.md](docs/producao.md).

## Deploying to Vercel

1. Import the repository into Vercel.
2. Build Command: `NEXT_OUTPUT=export npm run build`; Output Directory: `out` (already set in `vercel.json`).
3. Point the domain you want (production: https://flow.logisticaexpert.com.br) to the project.

The same contents of `out/` also work on any other static file server, as long as `/app`, `/relatorio` and `/compartilhar` are served from `app.html`, `relatorio.html` and `compartilhar.html`, and the security headers are configured on the host.

## Architecture and stack

- Next.js 15 (App Router), React 19 and TypeScript.
- React Flow for the canvas, Zustand for state and Tailwind CSS for styling.
- Local persistence in IndexedDB.
- `src/lib/`: calculations, migration, validation, backup, geometry, swimlanes, subprocesses and opportunities.
- `src/components/`: canvas, registries, panels and analysis.
- `src/app/`: home page (`/`), editor (`/app`), printable report (`/relatorio`) and read-only shared view (`/compartilhar`).

More details in [docs/arquitetura.md](docs/arquitetura.md), [docs/formulas-financeiras.md](docs/formulas-financeiras.md) and [docs/formato-obp.md](docs/formato-obp.md).

## Tests

```bash
npm run typecheck
npm test
npm run test:e2e   # build + Playwright with Google Chrome (and pdfinfo/pdftotext, from poppler-utils)
npm run verificar  # lint + typecheck + unit tests
```

## Roadmap

Items that change a calculation rule or require a server depend on the maintainer's decision (see [CONTRIBUTING.md](CONTRIBUTING.md)):

- A percentage per decision branch, so the cost reflects how many times each path happens.
- Automatic backup to a file and, optionally, synchronization between computers.
- Version history and comments per flow.
- AI to suggest the Proposed scenario and write the report summary, after measuring the quality of the first stage.

## Contributing and security

Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). To report vulnerabilities, follow [SECURITY.md](SECURITY.md) and do not open a public issue.

## License

Licensed under MIT OR Apache-2.0, at your option: [MIT](LICENSE-MIT) or [Apache License 2.0](LICENSE-APACHE).

© 2026 Adolpho Neto (LogisticaExpert).
