# Como contribuir

Obrigado pelo interesse no Expert Flow. Este guia é curto de propósito.

## Antes de começar

- Abra uma **issue** descrevendo o problema (não a solução) antes de uma mudança grande.
- Requer Node.js >= 24 (`nvm use` lê `.nvmrc`). Instale com `npm ci`.
- Idioma: documentação em português do Brasil e valores em BRL. Todo texto da interface entra nos dois catálogos, `src/lib/i18n/ptBR.ts` (padrão) e `src/lib/i18n/en.ts`; `tests/i18n.test.ts` falha se faltar uma chave.

## Fluxo de trabalho

1. Crie uma branch a partir de `main` (`fix/...`, `feat/...`, `docs/...`). Nunca commite direto em `main`.
2. Faça commits pequenos, com mensagem no formato `tipo(área): o que mudou` (ex.: `fix(compartilhar): limita a descompressão`).
3. Rode `npm run verificar` (lint, tipos e testes unitários). Para mudanças na interface, rode também `npm run test:e2e` (usa o Google Chrome instalado).
4. Abra o pull request preenchendo o checklist do template.

## Gate obrigatório

Todo pull request precisa passar em `npm run verificar`. Se a mudança toca a interface, também em `npm run test:e2e`. A porta dos testes de tela pode ser trocada com a variável `PORTA_E2E`.

## Documentação junto com a interface

Mudou tela, texto, fluxo de uso, nome de arquivo baixado ou formato de dados? Atualize no mesmo pull request o `CHANGELOG.md` e os documentos afetados (`README.md` e `docs/`). Mudança de interface sem documentação atualizada não entra.

## Arquivos protegidos

Não altere sem combinar antes, em uma issue, e sem aprovação do mantenedor:

- `src/lib/custos.ts`, `src/lib/retorno.ts`, `src/lib/formato.ts`
- `package-lock.json` (só muda junto com uma mudança de dependência aprovada)
- `vercel.json`, `next.config.ts`
- `tunel/`

Também não renomeie o que guarda os dados das pessoas: o banco IndexedDB e o `BroadcastChannel` `ops-blueprint-br`, as chaves `opsbp:*` e o campo `"app"` dos arquivos `.json`/`.obp`. Arquivos exportados por versões antigas precisam continuar abrindo. Os arquivos novos baixados usam o prefixo `expert-flow-*`.

## Regras que não mudam sem conversa

- **Fórmulas financeiras** (`src/lib/custos.ts`, `resumoCenario`): só mudam com justificativa, testes de regressão e aprovação do mantenedor. Veja [docs/formulas-financeiras.md](docs/formulas-financeiras.md).
- **Dados reais de clientes** nunca entram no repositório (`seeds/*.json` é ignorado). Exemplos devem ser anônimos, com prefixo `[TESTE]` ou `[MODELO]`.
- **Segredos** (senhas, tokens, chaves) nunca entram no código, nos testes nem nas capturas.
- **Dados ficam no navegador.** A única conexão externa é a IA opcional (`src/lib/ia/`), sempre com confirmação. Não adicione backend, telemetria ou chamadas de rede sem discutir antes (a política de segurança do conteúdo bloqueia origens externas).
- Todo defeito corrigido ganha um teste que falha sem a correção.

## Estilo de texto (PT-BR)

- Português do Brasil, frases curtas e diretas, voltadas a quem opera o armazém. Evite termos em inglês quando houver palavra comum em português.
- A marca se escreve **LogisticaExpert** (uma palavra, sem acento).
- Use os termos do [GLOSSARY.md](GLOSSARY.md) (Cliente, Fluxo, Cenário, Atividade, Cargo, Sistema).
- **Três siglas externas são proibidas** em qualquer arquivo ou nome de arquivo, inclusive comentários, testes e mensagens de commit: as das duas associações internacionais de supply chain que começam com A e a do modelo de referência de quatro letras que começa com S. Escreva "boas práticas de armazenagem". O teste `tests/textos-sem-entidade-externa.test.ts` confere parte disso; a revisão confere o restante.

## Acessibilidade (checklist para mudanças de interface)

- [ ] Todo controle tem nome acessível; rótulos ARIA válidos.
- [ ] Funciona só com teclado, com foco visível e ordem lógica; janelas fecham com Esc.
- [ ] Contraste mínimo 4,5:1 para texto (veja [docs/design-system.md](docs/design-system.md)).
- [ ] A informação não depende só de cor.
- [ ] Tabelas com nome acessível e cabeçalhos com `scope`.
- [ ] Alvos de toque confortáveis no celular (44 px) e sem rolagem horizontal da página.

## Estilo de código

- TypeScript estrito, sem `any` novo. Lint sem avisos.
- Número digitado: use `CampoNumero` com um teto de `MAXIMO`. Nunca `parseFloat` ou `Number()` direto no texto.
- Componentes pequenos; lógica de negócio em `src/lib/` (pura, testável sem React).

## Licença

O projeto é licenciado sob MIT OR Apache-2.0, à escolha de quem usa: [MIT](LICENSE-MIT) ou [Apache License 2.0](LICENSE-APACHE).

## Segurança

Detalhes de vulnerabilidades nunca vão em issue pública. Veja como relatar em privado em [SECURITY.md](SECURITY.md).
