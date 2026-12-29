# Expert Flow v0.14.0 — notas de release (RASCUNHO)

> **Nada foi publicado.** A publicação, o GitHub Release, a tag e os tópicos do repositório dependem da aprovação do Adolpho.

Data: 29/12/2026. Versão `0.14.0`.

## Resumo do lote nota 10 (PT-BR)

### Comunidade e padronização

- A marca aparece sempre como **LogisticaExpert**.
- Os arquivos baixados passam a se chamar `expert-flow-*` (backup geral, backup por cliente, resgate e cópia desta aba).
- Novo `ATTRIBUTION.md`, com as licenças de terceiros, a origem da fonte Inter e das imagens.
- Guia de contribuição com estilo PT-BR, documentação junto com a interface, acessibilidade, arquivos protegidos e gate `npm run verificar`.
- Política de segurança atualizada para o repositório público.
- Modelos de pull request e de issue revisados, com um novo para dúvida ou documentação.

### Base de qualidade

- Página 404 em português, textos sem termos em inglês, guia de estilo PT-BR e glossário ampliado.
- Cabeçalho da página inicial corrigido no celular e zoom da prévia de modelos em português.
- Backup do modelo de armazém regenerado e importável.

### Documentação

- Cinco guias de uso, README reorganizado e documentos técnicos revisados.

### Ajuda e acabamento

- "Ajuda e guias" dentro do app, com atalhos de teclado.
- Prévia ao compartilhar o endereço, `robots.txt`, `sitemap.xml` e relatório sem estouro no celular.

### Acessibilidade

- Ajustes com referência na WCAG 2.2 AA nas quatro rotas. Não é declaração de conformidade: veja [acessibilidade.md](acessibilidade.md).

### Arquivos e uso sem internet

- Uso sem internet, com atualização só depois do clique em **Atualizar**.
- Manifest, ícones e JSON Schemas do backup e do compartilhamento.

## Compatibilidade

- Backups `blueprint-*.json` e arquivos `.obp` exportados antes continuam abrindo: a importação lê o conteúdo, não o nome.
- Nada muda no armazenamento do navegador nem no formato dos arquivos.
- As fórmulas financeiras não mudam nesta frente.

## Tópicos propostos para o repositório

`processos`, `fluxograma`, `custos`, `logistica`, `armazem`, `bpmn`, `local-first`, `portugues`, `nextjs`

## Pacote estático (`out/` + `SHA256SUMS.txt`)

Rodar na raiz, a partir do commit que será marcado, com Node 24 e árvore limpa:

```sh
npm ci
npm run verificar
rm -rf out                      # apaga só a saída de um build anterior
NEXT_OUTPUT=export npm run build

# Licenças que acompanham o pacote (a OFL da fonte Inter exige o texto junto)
mkdir -p out/licencas
cp LICENSE ATTRIBUTION.md out/licencas/
# Todas as dependências de produção do package-lock.json, diretas e indiretas
# (os opcionais, como o sharp, ficam fora: não entram em out/)
node -e '
const fs = require("fs");
for (const [dir, p] of Object.entries(require("./package-lock.json").packages)) {
  if (!dir || p.dev || p.devOptional || p.optional || !fs.existsSync(dir)) continue;
  const nome = dir.replace(/^node_modules\//, "").replace(/[\/@]/g, "_");
  const arquivos = fs.readdirSync(dir).filter((f) => /^licen[cs]e/i.test(f));
  if (!arquivos.length) console.warn("sem arquivo de licença:", dir);
  for (const f of arquivos) fs.copyFileSync(`${dir}/${f}`, `out/licencas/${nome}_${f}`);
}'

# Pacotes que o laço avisa como "sem arquivo de licença": @next/env é do repositório
# do Next.js; client-only é um marcador do time do React (mesma licença MIT)
cp node_modules/next/license.md out/licencas/_next_env_license.md
cp node_modules/react/LICENSE out/licencas/client-only_LICENSE

# Código de terceiros que o JavaScript e o CSS gerados levam e que o laço não alcança
cp docs/licencas/core-js-LICENSE.txt out/licencas/core-js_LICENSE.txt
cp node_modules/next/dist/compiled/path-to-regexp/LICENSE out/licencas/path-to-regexp_LICENSE
cp node_modules/next/dist/compiled/process/LICENSE out/licencas/process_LICENSE
cp node_modules/tailwindcss/LICENSE out/licencas/tailwindcss_LICENSE

# Somas de verificação de todos os arquivos do pacote
(cd out && find . -type f ! -name SHA256SUMS.txt -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS.txt)
(cd out && sha256sum --check --quiet SHA256SUMS.txt)

git checkout -- tsconfig.json next-env.d.ts   # se o build os tiver reescrito
```

Se o laço avisar outro pacote além de `@next/env` e `client-only`, acrescente o texto da licença antes de publicar. Ao atualizar o `next`, confira em `out/_next/static` a versão do `core-js` (e baixe o `LICENSE` da mesma versão para `docs/licencas/`) e se há outro código embutido; atualize o [ATTRIBUTION.md](../ATTRIBUTION.md).

`out/` não é versionado. Em servidor estático, configure os cabeçalhos e as rotas conforme [producao.md](producao.md).

## Antes de publicar (com aprovação do Adolpho)

- [ ] Versão atualizada em `package.json` e `CHANGELOG.md`
- [ ] `npm run verificar` e `npm run test:e2e` passando no commit final
- [ ] Pacote `out/` gerado e conferido com `SHA256SUMS.txt`
- [ ] Relato privado de vulnerabilidade ativado e testado (*Settings* → *Code security* → *Private vulnerability reporting*, com aprovação do Adolpho; a consulta `gh api repos/logisticaexpertoficial/expert-flow/private-vulnerability-reporting` deve retornar `{"enabled":true}`)
- [ ] Depois do merge das frentes, nenhum documento cita o nome antigo `blueprint-*.json` como nome de arquivo baixado (conferir `docs/formato-obp.md` e `docs/guias/backup-e-dados.md`)
- [ ] Aprovação para publicar, criar a tag e o GitHub Release
- [ ] Aprovação para aplicar os tópicos no repositório
