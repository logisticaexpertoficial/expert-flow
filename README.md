# Expert Flow

[![CI](https://github.com/logisticaexpertoficial/expert-flow/actions/workflows/ci.yml/badge.svg)](https://github.com/logisticaexpertoficial/expert-flow/actions/workflows/ci.yml)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)

Ferramenta de consultoria para desenhar processos, calcular custos e comparar o cenário **Atual** com o **Proposto**. Interface em português do Brasil e valores em reais (BRL). Tudo fica no navegador, em IndexedDB, sem backend e sem login.

Nasceu na logística, mas funciona para qualquer processo com pessoas, sistemas e custos.

> **English summary.** Expert Flow is a local-first consulting tool for mapping business processes (born in logistics, useful for any process), estimating monthly costs of people, systems and equipment, and comparing the current process with a proposed one. It highlights automation opportunities and produces a PDF report for the client. All data stays in the browser (IndexedDB); there is no server and no login. Released under the MIT license.

**Demo:** https://flow.logisticaexpert.com.br

## O problema

Mapear o processo de um armazém quase sempre começa com uma visita, anotações, uma planilha e um desenho que ninguém atualiza depois. A dificuldade aparece na pergunta que decide o projeto: quanto custa hoje, quanto custaria depois e de onde vem a diferença?

O Expert Flow junta o desenho do processo e o cálculo de custos no mesmo lugar, para que a comparação entre o jeito atual e o proposto seja feita com método e com números rastreáveis.

## Funcionalidades

- **Clientes**: cada cliente tem seus cargos, sistemas, equipamentos e fluxos.
- **Cargos e equipes**: cadastro de cargos com custo/hora.
- **Sistemas com logo**: mensalidade e custo por uso opcionais.
- **Desenho do fluxo**: Atividade, Início, Fim, Decisão, Subprocesso e Raia; atividades manuais, de sistema, híbridas ou automáticas.
- **Raias** horizontais por área, cargo ou sistema.
- **Subprocessos** que apontam para outro fluxo do mesmo cliente.
- **Atual × Proposto**: crie o Proposto a partir do Atual e compare custos, horas e diferenças por atividade.
- **Oportunidades de automação**: ranking das atividades com maior potencial de análise.
- **Visão do cliente**: consolidação dos fluxos e do total mensal.
- **Relatório PDF** para o cliente (imprimir / salvar em PDF), com modelos estratégico, tático, operacional e personalizado, e marca configurável.
- **Compartilhamento sem R$**: link ou arquivo `.obp` somente leitura; por padrão, R$/h, mensalidades e custos são removidos dos dados exportados.
- **Rascunho a partir de texto**: cole o processo em lista ou texto corrido; decisões, tempos, frequências, cargos e retrabalho ("volta ao passo 2") viram desenho. Funciona offline.
- **Organizar com IA (opcional)**: conecte sua conta do OpenRouter para transformar conversas e transcrições em passos. Você vê o que será enviado e confere o resultado. Veja [docs/ia.md](docs/ia.md).
- **Modelos de fluxo** do ciclo de armazém (recebimento, armazenagem, reabastecimento, separação, embalagem, expedição, inventário cíclico e devoluções), alinhados a boas práticas de armazenagem.

## Privacidade: local-first

Os dados ficam apenas no navegador de quem usa (IndexedDB). Não há servidor nem login, e nenhum dado é enviado, com uma exceção opcional: se você conectar a IA, o texto que confirmar é enviado ao OpenRouter. Faça backup exportando o arquivo JSON com frequência. O IndexedDB é separado por origem (esquema, domínio e porta): ao trocar de endereço, exporte o backup no endereço antigo e importe no novo.

## Como rodar

Requer Node.js >= 24 (`nvm use` lê `.nvmrc`).

```bash
npm ci
npm run dev        # http://localhost:3456
```

Build de produção com Node:

```bash
npm run build
npm start          # http://localhost:3456
```

Build estático (HTML/CSS/JS em `out/`, para hospedagem sem Node, como a Vercel):

```bash
NEXT_OUTPUT=export npm run build
```

Na Vercel, o `vercel.json` da raiz define o build estático (`NEXT_OUTPUT=export npm run build`, saída `out/`), as rotas limpas `/relatorio` e `/compartilhar` e os cabeçalhos de segurança. No modo estático o Next não envia esses cabeçalhos; em outro servidor estático, configure-os no host. Veja [docs/producao.md](docs/producao.md).

## Publicar na Vercel

1. Importe o repositório na Vercel.
2. Build Command: `NEXT_OUTPUT=export npm run build`; Output Directory: `out` (já definidos no `vercel.json`).
3. Aponte o domínio desejado (produção: https://flow.logisticaexpert.com.br) para o projeto.

O mesmo conteúdo de `out/` também funciona em qualquer outro servidor de arquivos estáticos, desde que `/relatorio` e `/compartilhar` sejam servidos a partir de `relatorio.html` e `compartilhar.html` e os cabeçalhos de segurança sejam configurados no host.

## Arquitetura e stack

- Next.js 15 (App Router), React 19 e TypeScript.
- React Flow para o canvas, Zustand para o estado e Tailwind CSS para o estilo.
- Persistência local em IndexedDB.
- `src/lib/`: cálculos, migração, validação, backup, geometria, raias, subprocessos e oportunidades.
- `src/components/`: canvas, cadastros, painéis e análise.
- `src/app/relatorio/` e `src/app/compartilhar/`: relatório imprimível e visão compartilhada somente leitura.

Mais detalhes em [docs/arquitetura.md](docs/arquitetura.md), [docs/formulas-financeiras.md](docs/formulas-financeiras.md) e [docs/formato-obp.md](docs/formato-obp.md).

## Testes

```bash
npm run typecheck
npm test
npm run test:e2e   # build + Playwright com Google Chrome (e pdfinfo/pdftotext, do poppler-utils)
npm run verificar  # lint + typecheck + testes unitários
```

## Roadmap

Itens que mudam regra de cálculo ou exigem servidor dependem de decisão do mantenedor (veja [CONTRIBUTING.md](CONTRIBUTING.md)):

- Percentual por ramo de decisão, para o custo refletir quantas vezes cada caminho acontece.
- Backup automático em arquivo e, opcionalmente, sincronização entre computadores.
- Histórico de versões e comentários por fluxo.
- IA para sugerir o Proposto e escrever o resumo do relatório, depois de medir a qualidade da primeira etapa.

## Contribuir e segurança

Leia [CONTRIBUTING.md](CONTRIBUTING.md) e o [Código de conduta](CODE_OF_CONDUCT.md). Para relatar vulnerabilidades, siga [SECURITY.md](SECURITY.md) e não abra issue pública.

## Licença

[MIT](LICENSE) © 2026 Adolpho Neto (Logística Expert).
