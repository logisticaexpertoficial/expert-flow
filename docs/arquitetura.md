# Arquitetura

Visão de alto nível do Expert Flow. O uso está nos guias em [guias/](guias/visao-geral.md); o detalhe técnico, nos demais documentos desta pasta.

## Princípios

1. **Local-first.** Tudo fica no navegador (IndexedDB: banco `ops-blueprint-br`, store `workflow`, chave `dados-v3`). Não há backend, login nem telemetria. A única conexão externa é a IA opcional ([ia.md](ia.md)).
2. **Motor financeiro único.** Todo valor em R$ sai de `resumoCenario` (`src/lib/custos.ts`). Telas, relatório e comparativo só apresentam o que o motor calcula. Ver [formulas-financeiras.md](formulas-financeiras.md).
3. **Lógica pura fora do React.** Regras ficam em `src/lib/` (testáveis com `node --test`, sem DOM). Componentes só montam a interface.
4. **Um único leitor de números.** Todo número digitado passa por `lerNumero` (`src/lib/formato.ts`), no padrão brasileiro: "1.000" é mil. Os tetos ficam em `src/lib/limitesNumericos.ts` e a tela usa sempre `CampoNumero`.
5. **Entradas externas são hostis.** Arquivos, backups e links passam por validação, migração e limites antes de tocar o estado.

## Rotas

São quatro páginas estáticas:

| Rota | Arquivo | Papel | Acesso aos dados |
|---|---|---|---|
| `/` | `src/app/page.tsx` | Página inicial (server component) com atalhos para o editor | Só leitura, para saber se há trabalho salvo (`src/lib/trabalhoSalvo.ts`); não cria o banco |
| `/app` | `src/app/app/page.tsx` | Editor completo | Lê e grava |
| `/relatorio` | `src/app/relatorio/page.tsx` | Relatório A4 de um fluxo (`?cliente=...&fluxo=...`) | Lê o store; grava premissas, nome e marca quando editados |
| `/compartilhar` | `src/app/compartilhar/page.tsx` | Visão somente leitura de `#p=` ou `.obp` | Nenhum |

O editor aceita `/app?modelo=<id>` e `/app?novo=1` (`src/lib/entrada.ts`). Os atalhos só acrescentam cliente quando preciso e saem do endereço depois de aplicados. O retorno do login da IA vai para `/app`; um retorno antigo para `/` é repassado ao editor.

## Stack

Next.js 15 (App Router, páginas estáticas), React 19, TypeScript 5.9, Tailwind, Zustand (estado), React Flow 11 (canvas), IndexedDB, `node --test` (unitários) e Playwright com Chrome (e2e).

## Mapa do código

| Pasta | O que há |
|---|---|
| `src/lib/` | Modelo (`tipos.ts`), motor (`custos.ts`, `composicao.ts`, `comparativo.ts`, `consolidado.ts`), relatório (`relatorio.ts`, `relatorioHoras.ts`), oportunidades, subprocessos, raias, avisos, migração/validação/backup, compartilhamento (`compartilhar.ts`), armazenamento (`storage.ts`) e estado (`store.ts`) |
| `src/lib/ia/` | IA opcional: conexão (PKCE), privacidade, pedido e conferência da resposta |
| `src/components/` | Canvas (`WorkflowCanvas.tsx`), nós, painéis, cadastros (Gente, Equipamentos, Sistemas), relatório, desenho vetorial (`DesenhoFluxo.tsx`) e diálogos |
| `src/components/landing/` | Botões, prévia e retorno do login usados pela página inicial |
| `src/app/` | As quatro rotas acima, layout e tela de erro |
| `tests/` | Testes unitários (um arquivo por tema ou por correção) |
| `e2e/` | Roteiros Playwright: criação de dados pela interface, canvas, relatório, compartilhamento |
| `docs/` | Guias de uso e documentação técnica |

## Fluxo de dados

```
Interface ──► store (Zustand) ──► storage.ts ──► IndexedDB (ops-blueprint-br / workflow / dados-v3)
                  │
                  ├─► src/lib/custos.ts (resumoCenario) ──► painéis, relatório, comparativo
                  └─► compartilhar.ts ──► link #p= / arquivo .obp ──► /compartilhar (somente leitura)
```

A página `/compartilhar` não importa o store nem o IndexedDB: o pacote vive só na memória da aba. Ver [formato-obp.md](formato-obp.md).

## Segurança por construção

CSP restritiva e cabeçalhos em `next.config.ts` (servidor Node) e `vercel.json` (site estático); limite de 20 MB para entradas e para a descompressão; textos importados truncados em 10.000 caracteres; compartilhamento padrão sem valores em R$. Ver [SECURITY.md](../SECURITY.md).

## Pontos de atenção conhecidos

- Os dados vivem em um único registro no IndexedDB; um cliente muito grande regrava tudo a cada salvamento.
- `reactflow` 11 é a linha legada; existe `@xyflow/react`. A migração só compensa para mapas acima de ~2.000 nós.
- Arquivos grandes de código (`WorkflowCanvas.tsx`, `store.ts`, `storage.ts`, `Recursos.tsx`, `rascunho.ts`) são candidatos a divisão gradual, sempre com testes.
