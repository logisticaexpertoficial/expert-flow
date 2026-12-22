import test from "node:test";
import assert from "node:assert/strict";
import { LIMITE_ARQUIVO, MAX_TEXTO_LIVRE, ERRO_TAMANHO, arquivoExcedeLimite, limitarTextosImportados, temTextoLongo } from "../src/lib/limitesEntrada.ts";
import { lerBackup } from "../src/lib/backup.ts";
import { lerPacoteTexto } from "../src/lib/compartilhar.ts";
import { lerPacoteConsultor } from "../src/lib/pacoteConsultor.ts";

test("20 MB: limite inclusivo e recusa nos três leitores antes do JSON", () => {
  assert.equal(arquivoExcedeLimite({ size: LIMITE_ARQUIVO }), false);
  assert.equal(arquivoExcedeLimite({ size: LIMITE_ARQUIVO + 1 }), true);
  const grande = " ".repeat(LIMITE_ARQUIVO + 1);
  for (const ler of [lerBackup, lerPacoteTexto, lerPacoteConsultor]) {
    assert.deepEqual(ler(grande), { ok: false, erros: [ERRO_TAMANHO] });
  }
});
test("textos importados são limitados sem alterar o original ou referências", () => {
  const texto = "á".repeat(MAX_TEXTO_LIVRE + 1);
  const original = { nome: texto, fluxos: [{ premissas: texto, atual: { nodes: [{ id: texto, data: { label: texto } }] } }] };
  const limitado = limitarTextosImportados(original) as typeof original;
  assert.equal(limitado.nome.length, MAX_TEXTO_LIVRE);
  assert.equal(limitado.fluxos[0].premissas.length, MAX_TEXTO_LIVRE);
  assert.equal(limitado.fluxos[0].atual.nodes[0].data.label.length, MAX_TEXTO_LIVRE);
  assert.equal(limitado.fluxos[0].atual.nodes[0].id, texto);
  assert.equal(original.nome, texto);
  assert.equal(temTextoLongo(original), true);
  assert.equal(temTextoLongo(limitado), false);
});

test("importação normaliza os três formatos e leitura local preserva textos", async () => {
  const { criarDadosExemplo } = await import("../src/lib/exemplo.ts");
  const { gerarBackup } = await import("../src/lib/backup.ts");
  const { criarPacote } = await import("../src/lib/compartilhar.ts");
  const { criarModeloUsuario } = await import("../src/lib/modelosUsuario.ts");
  const { criarPacoteConsultor } = await import("../src/lib/pacoteConsultor.ts");
  const { validarClientes } = await import("../src/lib/validacao.ts");
  const clientes = criarDadosExemplo().clientes;
  clientes[0].fluxos[0].premissas = "[TESTE] " + "x".repeat(MAX_TEXTO_LIVRE);
  const local = validarClientes(clientes);
  assert.ok(local.ok);
  assert.equal(local.valor[0].fluxos[0].premissas, clientes[0].fluxos[0].premissas);
  const backup = lerBackup(JSON.stringify(gerarBackup(clientes, "tudo")));
  assert.ok(backup.ok);
  assert.equal(backup.valor[0].fluxos[0].premissas.length, MAX_TEXTO_LIVRE);
  const pacote = lerPacoteTexto(JSON.stringify(criarPacote(clientes[0], clientes[0].fluxos[0].id)));
  assert.ok(pacote.ok);
  assert.equal(pacote.valor.fluxo.premissas.length, MAX_TEXTO_LIVRE);
  const modelo = criarModeloUsuario(clientes[0], clientes[0].fluxos[0].id, "[TESTE] Modelo");
  const consultor = lerPacoteConsultor(JSON.stringify(criarPacoteConsultor([modelo], null)));
  assert.ok(consultor.ok);
  assert.equal(consultor.valor.modelos[0].cliente.fluxos[0].premissas.length, MAX_TEXTO_LIVRE);
});

test("migração local de exemplo preserva o texto que excede o limite sem o prefixo", async () => {
  const { clientesParaVersaoAtual } = await import("../src/lib/migracao.ts");
  const texto = "x".repeat(MAX_TEXTO_LIVRE + 1);
  const clientes = [{
    id: "legado", nome: "[TESTE] Cliente", cargos: [], sistemas: [], recursos: [],
    fluxos: [{
      id: "fluxo", nome: "[TESTE] Fluxo", premissas: "[TESTE] " + texto,
      atual: { nodes: [], edges: [] }, proposto: null,
    }],
  }];
  const migrado = clientesParaVersaoAtual(3, clientes);
  assert.ok(migrado.ok);
  assert.equal(migrado.valor[0].fluxos[0].premissas, texto);
  assert.equal(temTextoLongo(migrado.valor), true);
  assert.deepEqual(clientesParaVersaoAtual(3, migrado.valor), migrado);
});
