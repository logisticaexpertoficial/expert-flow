# Expert Flow v0.14.0 — notas de release

Data: 29/12/2026. Versão `0.14.0`.

Esta versão reúne o lote de acabamento em seis frentes, todo em português do Brasil.

## Qualidade e página 404 em português

- Nova página 404 em português, com o título "Página não encontrada" e atalhos para a ferramenta e para a página inicial.
- Textos da interface revisados para evitar termos em inglês, com novo guia de estilo PT-BR e glossário ampliado.
- No celular, o cabeçalho da página inicial fica em duas linhas e não cobre a seção aberta.
- Os botões de zoom da prévia de modelos aparecem em português.
- O backup do modelo de armazém foi regenerado e pode ser importado normalmente.

## Documentação e cinco guias

- Cinco guias de uso: visão geral, primeiros passos, backup e dados, relatório e compartilhamento, e solução de problemas.
- README reorganizado, com índice, rotas, atalhos, backup e restauração.
- Documentos de arquitetura, produção, formato de arquivo e design revisados.

## UX e prévia de compartilhamento

- "Ajuda e guias" dentro do app, com os atalhos de teclado.
- Prévia da página inicial ao compartilhar o endereço (imagem Open Graph), além de `robots.txt` e `sitemap.xml`.
- O relatório e o link compartilhado cabem na largura do celular.

## Acessibilidade

- Ajustes com referência na WCAG 2.2 AA nas quatro rotas: "Pular para o conteúdo", devolução de foco, contraste, movimento reduzido e anúncios no desenho.
- O que foi e o que não foi verificado está em [docs/acessibilidade.md](acessibilidade.md). Não é uma declaração de conformidade.

## Uso sem internet, aviso de nova versão e JSON Schema

- Depois da primeira visita, o app abre sem internet.
- Quando há uma versão nova, o app mostra o aviso "Nova versão disponível" e só atualiza depois do clique em **Atualizar**.
- Manifest e ícones do app.
- JSON Schemas do backup e do compartilhamento em `docs/schema/`.

## Comunidade e marca LogisticaExpert

- A marca aparece sempre como **LogisticaExpert**.
- Os arquivos baixados passam a se chamar `expert-flow-*` (backup geral, backup por cliente, resgate e cópia da aba). Backups antigos `blueprint-*.json` e arquivos `.obp` continuam abrindo.
- Licenças de terceiros reunidas em `ATTRIBUTION.md`.
- Guia de contribuição, política de segurança e modelos de pull request e de issue revisados.

## Compatibilidade

- Nada muda no armazenamento do navegador nem no formato dos arquivos.
- As fórmulas financeiras não mudam nesta versão.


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
