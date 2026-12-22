# Como contribuir

Obrigado pelo interesse no Expert Flow. Este guia é curto de propósito.

## Antes de começar

- Abra uma **issue** descrevendo o problema (não a solução) antes de uma mudança grande.
- Requer Node.js >= 24 (`nvm use` lê `.nvmrc`). Instale com `npm ci`.
- Idioma: interface e documentação em português do Brasil, valores em BRL.

## Fluxo de trabalho

1. Crie uma branch a partir de `main` (`fix/...`, `feat/...`, `docs/...`). Nunca commite direto em `main`.
2. Faça commits pequenos, com mensagem no formato `tipo(área): o que mudou` (ex.: `fix(compartilhar): limita a descompressão`).
3. Rode `npm run verificar` (lint, tipos e testes unitários). Para mudanças na interface, rode também `npm run test:e2e` (usa o Google Chrome instalado).
4. Abra o pull request preenchendo o checklist do template.

## Regras que não mudam sem conversa

- **Fórmulas financeiras** (`src/lib/custos.ts`, `resumoCenario`): só mudam com justificativa, testes de regressão e aprovação do mantenedor. Veja [docs/formulas-financeiras.md](docs/formulas-financeiras.md).
- **Dados reais de clientes** nunca entram no repositório (`seeds/*.json` é ignorado). Exemplos devem ser anônimos, com prefixo `[TESTE]` ou `[MODELO]`.
- **Segredos** (senhas, tokens, chaves) nunca entram no código, nos testes nem nas capturas.
- **Dados ficam no navegador.** A única conexão externa é a IA opcional (`src/lib/ia/`), sempre com confirmação. Não adicione backend, telemetria ou chamadas de rede sem discutir antes (a política de segurança do conteúdo bloqueia origens externas).
- Todo defeito corrigido ganha um teste que falha sem a correção.

## Estilo

- TypeScript estrito, sem `any` novo. Lint sem avisos.
- Número digitado: use `CampoNumero` com um teto de `MAXIMO`. Nunca `parseFloat` ou `Number()` direto no texto.
- Componentes pequenos; lógica de negócio em `src/lib/` (pura, testável sem React).
- Acessibilidade: rótulos ARIA válidos, contraste AA, uso por teclado.

## Segurança

Vulnerabilidades não vão em issue pública. Veja [SECURITY.md](SECURITY.md).
