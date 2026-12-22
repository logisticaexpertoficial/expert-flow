import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { codificarPacote, criarPacote, decodificarPacote } from "../src/lib/compartilhar.ts";
import { criarClienteDeModelo } from "../src/lib/modelos.ts";
import { ERRO_TAMANHO, LIMITE_ARQUIVO } from "../src/lib/limitesEntrada.ts";

const b64u = (b: Buffer) => b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

test("R5: link válido continua abrindo (ida e volta)", async () => {
  const c = criarClienteDeModelo("armazem");
  const f = c.fluxos[c.fluxos.length - 1];
  const r = await decodificarPacote(await codificarPacote(criarPacote(c, f.id)));
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.valor.fluxo.id, f.id);
});

test("R5: bomba de descompressão (zeros acima de 20 MiB) é recusada com erro de tamanho", async () => {
  const bomba = deflateRawSync(Buffer.alloc(LIMITE_ARQUIVO * 4, 0x20), { level: 9 });
  assert.ok(bomba.length < 200_000, "entrada comprimida pequena");
  const r = await decodificarPacote(b64u(bomba));
  assert.equal(r.ok, false);
  if (!r.ok) assert.deepEqual(r.erros, [ERRO_TAMANHO]);
});

test("R5: código base64 maior que o limite é recusado sem decodificar", async () => {
  const r = await decodificarPacote("A".repeat(LIMITE_ARQUIVO + 1));
  assert.equal(r.ok, false);
  if (!r.ok) assert.deepEqual(r.erros, [ERRO_TAMANHO]);
});

test("R5: lixo e link truncado continuam com a mensagem de link corrompido", async () => {
  for (const cod of ["@@@", "AAAA", b64u(Buffer.from("não é deflate"))]) {
    const r = await decodificarPacote(cod);
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.erros[0], /corrompido|JSON|compartilhamento/);
  }
});
