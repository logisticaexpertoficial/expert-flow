import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("../", import.meta.url));
const ignorar = /^(?:node_modules|\.git|\.next.*|\.smoke|tunel|test-results|out|.*\.tsbuildinfo)$/;
const termos = [[97, 112, 105, 99, 115], [97, 115, 99, 109]]
  .map((codigos) => String.fromCharCode(...codigos))
  // A terceira sigla só vale como palavra inteira: as mesmas letras aparecem dentro de palavras comuns.
  .concat(`\\b${String.fromCharCode(115, 99, 111, 114)}\\b`)
  .join("|");
const padrao = new RegExp(termos, "i");
const ocultar = new RegExp(termos, "gi");

function verificarDiretorio(diretorio: string, encontrados: string[]): void {
  for (const entrada of readdirSync(join(raiz, diretorio), { withFileTypes: true })) {
    if (ignorar.test(entrada.name)) continue;
    const caminho = join(diretorio, entrada.name);

    if (padrao.test(caminho)) {
      encontrados.push(caminho.replace(ocultar, "[omitido]"));
    } else if (entrada.isDirectory()) {
      verificarDiretorio(caminho, encontrados);
    } else if (entrada.isFile()) {
      const conteudo = readFileSync(join(raiz, caminho));
      if (!conteudo.includes(0) && padrao.test(conteudo.toString("utf8"))) {
        encontrados.push(caminho);
      }
    }
  }
}

test("arquivos do projeto usam referências neutras", () => {
  const encontrados: string[] = [];
  verificarDiretorio("", encontrados);
  assert.ok(
    encontrados.length === 0,
    encontrados.map((caminho) => `encontrada referência a entidade externa em ${caminho}`).join("\n"),
  );
});
