import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("../", import.meta.url));

const GUIAS = [
  "visao-geral",
  "primeiros-passos",
  "backup-e-dados",
  "relatorio-e-compartilhamento",
  "solucao-de-problemas",
].map((nome) => `docs/guias/${nome}.md`);

function arquivosMarkdown(pasta: string): string[] {
  return readdirSync(join(raiz, pasta), { withFileTypes: true }).flatMap((entrada) => {
    const caminho = `${pasta}/${entrada.name}`;
    if (entrada.isDirectory()) return arquivosMarkdown(caminho);
    return entrada.name.endsWith(".md") ? [caminho] : [];
  });
}

/** Destinos de links e imagens, `[x](destino)` e `[x]: destino`, fora de blocos e trechos de código. */
function destinos(markdown: string): string[] {
  const texto = markdown.replace(/^(```|~~~)[\s\S]*?^\1/gm, "").replace(/`[^`\n]*`/g, "");
  const emLinha = texto.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g);
  const porReferencia = texto.matchAll(/^\s*\[[^\]]+\]:\s*<?([^\s>]+)>?/gm);
  return [...emLinha, ...porReferencia].map((m) => m[1]);
}

test("os 5 guias de usuário existem e têm conteúdo", () => {
  for (const guia of GUIAS) {
    const caminho = join(raiz, guia);
    assert.ok(existsSync(caminho), `${guia} não existe`);
    assert.ok(readFileSync(caminho, "utf8").trim().length > 0, `${guia} está vazio`);
  }
});

test("README.md aponta para os 5 guias", () => {
  const links = destinos(readFileSync(join(raiz, "README.md"), "utf8")).map((d) => d.split("#")[0]);
  for (const guia of GUIAS) assert.ok(links.includes(guia), `README.md sem link para ${guia}`);
});

test("links relativos de README.md e docs/ apontam para arquivos do repositório", () => {
  const quebrados: string[] = [];
  for (const arquivo of ["README.md", ...arquivosMarkdown("docs")]) {
    for (const destino of destinos(readFileSync(join(raiz, arquivo), "utf8"))) {
      // Endereços com esquema (https:, mailto:) e âncoras da própria página ficam de fora.
      if (/^[a-z][a-z0-9+.-]*:/i.test(destino) || destino.startsWith("//") || destino.startsWith("#")) continue;
      const semAncora = decodeURIComponent(destino.split(/[?#]/)[0]);
      const alvo = resolve(raiz, dirname(arquivo), semAncora);
      const dentro = relative(raiz, alvo).split(sep)[0] !== "..";
      if (!dentro || !existsSync(alvo) || !statSync(alvo).isFile()) quebrados.push(`${arquivo} -> ${destino}`);
    }
  }
  assert.deepEqual(quebrados, []);
});
