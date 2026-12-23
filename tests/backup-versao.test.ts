import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gerarBackup, avisoVersaoBackup, lerBackup } from "../src/lib/backup.ts";
import { criarCliente } from "../src/lib/operacoes.ts";
import { versaoApp } from "../src/lib/versao.ts";

test("backup registra versão do app e avisa sem impedir leitura de versão mais nova", () => {
  const b = gerarBackup([criarCliente("[TESTE] Versão")], "tudo");
  assert.equal(b.appVersao, versaoApp);
  for (const appVersao of ["0.7.0", versaoApp, undefined, "inválida"]) {
    const texto = JSON.stringify({ ...b, appVersao });
    assert.equal(avisoVersaoBackup(texto), null);
    assert.equal(lerBackup(texto).ok, true);
  }
  for (const appVersao of [versaoApp.replace(/\d+$/, (p) => String(Number(p) + 1)), "99.0.0"]) {
    const texto = JSON.stringify({ ...b, appVersao });
    assert.match(avisoVersaoBackup(texto)!, /versão mais nova/);
    assert.equal(lerBackup(texto).ok, true);
  }
  assert.equal(avisoVersaoBackup("{"), null);
});

test("versão exibida no app confere com package.json e CHANGELOG", () => {
  const pacote = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(versaoApp, pacote.version);
  const historico = readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8");
  assert.equal(versaoApp, historico.match(/^## \[?(\d+\.\d+\.\d+)/m)?.[1]);
});
