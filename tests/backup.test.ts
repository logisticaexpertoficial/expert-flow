import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gerarBackup, lerBackup, mesclarClientes, nomeArquivoBackup } from "../src/lib/backup.ts";
import { lerPacoteTexto } from "../src/lib/compartilhar.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { criarCliente, criarFluxo, duplicarFluxo } from "../src/lib/operacoes.ts";

test("backup: exportar e importar devolve os mesmos clientes", () => {
  const { clientes } = criarDadosExemplo();
  const texto = JSON.stringify(gerarBackup(clientes, "tudo"));
  const r = lerBackup(texto);
  assert.ok(r.ok);
  assert.deepEqual(r.valor, clientes);
});

test("backup: rejeita JSON inválido, outro app e versão futura", () => {
  const naoJson = lerBackup("{ isso não é json");
  assert.equal(naoJson.ok, false);
  assert.equal(lerBackup(JSON.stringify({ app: "outro", clientes: [] })).ok, false);
  const futuro = lerBackup(JSON.stringify({ ...gerarBackup(criarDadosExemplo().clientes, "tudo"), versao: 99 }));
  assert.equal(futuro.ok, false);
  assert.equal(lerBackup("[]").ok, false);
});

test("backup: aponta o campo com erro", () => {
  const b = gerarBackup(criarDadosExemplo().clientes, "tudo");
  const bruto = JSON.parse(JSON.stringify(b));
  bruto.clientes[0].cargos[0].custoHora = "caro";
  bruto.clientes[0].fluxos[0].atual.nodes[1].data.tempoMinutos = -3;
  const r = lerBackup(JSON.stringify(bruto));
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.ok(r.erros.some((e) => e.includes("cargos[0].custoHora")));
    assert.ok(r.erros.some((e) => e.includes("nodes[1].data.tempoMinutos") && e.includes("negativo")));
  }
});

test("backup: rejeita ids repetidos", () => {
  const c = criarCliente("[TESTE] A");
  const f = criarFluxo("[TESTE] F");
  c.fluxos = [f, { ...f }];
  assert.equal(lerBackup(JSON.stringify(gerarBackup([c], "cliente"))).ok, false);
});

test("backup: aceita arquivo no formato antigo da v0.1", () => {
  const r = lerBackup(JSON.stringify({ nodes: [{ id: "1", position: { x: 0, y: 0 }, data: { label: "[TESTE] X", tempoMinutos: 10, frequenciaMensal: 2, custoHora: 50 } }], edges: [] }));
  assert.ok(r.ok);
  assert.equal(r.valor[0].fluxos[0].atual.nodes[0].data.custoHoraManual, 50);
});

test("backup antigo da v0.2 continua importando (migrado para a v0.3)", () => {
  const texto = readFileSync(new URL("./fixtures/backup-v02.json", import.meta.url), "utf8");
  const r = lerBackup(texto);
  assert.ok(r.ok, r.ok ? "" : r.erros.join("\n"));
  const [c] = r.valor;
  assert.equal(c.nome, "Clínica v0.2");
  assert.deepEqual(c.sistemas.map((s) => s.nome), ["ERP", "Robô"]);
  assert.deepEqual(c.fluxos[0].proposto?.nodes[1].data.sistemaIds, ["ferr-erp", "ferr-robo"]);
  assert.equal(c.fluxos[0].proposto?.nodes[1].data.modo, "hibrida");
  // Exportar de novo sai como v0.3 e reimporta igual.
  const de3 = lerBackup(JSON.stringify(gerarBackup(r.valor, "tudo")));
  assert.ok(de3.ok);
  assert.deepEqual(de3.valor, r.valor);
});

test("backup v0.2 com erro aponta o campo (mesmo depois da migração)", () => {
  const bruto = JSON.parse(readFileSync(new URL("./fixtures/backup-v02.json", import.meta.url), "utf8"));
  bruto.clientes[0].ferramentas[0].custoMensal = -1;
  const r = lerBackup(JSON.stringify(bruto));
  assert.equal(r.ok, false);
  if (!r.ok) assert.ok(r.erros.some((e) => e.includes("sistemas[0].custoMensal")));
});

test("backup: logo válido é mantido; logo inválido ou enorme é recusado", () => {
  const { clientes } = criarDadosExemplo();
  const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  clientes[0].sistemas[0].logo = png;
  const ok = lerBackup(JSON.stringify(gerarBackup(clientes, "tudo")));
  assert.ok(ok.ok);
  assert.equal(ok.valor[0].sistemas[0].logo, png);

  for (const ruim of ["javascript:alert(1)", "data:image/svg+xml;base64,PHN2Zz4=", "data:image/png;base64," + "A".repeat(200_000)]) {
    const b = JSON.parse(JSON.stringify(gerarBackup(clientes, "tudo")));
    b.clientes[0].sistemas[0].logo = ruim;
    const r = lerBackup(JSON.stringify(b));
    assert.equal(r.ok, false, ruim.slice(0, 30));
    if (!r.ok) assert.ok(r.erros.some((e) => e.includes("sistemas[0].logo")));
  }
});

test("importação: nunca sobrescreve; id repetido entra como cópia", () => {
  const existente = criarCliente("[TESTE] Cliente A");
  const outro = criarCliente("[TESTE] Cliente B");
  const m = mesclarClientes([existente], [structuredClone(existente), outro]);
  assert.equal(m.clientes.length, 3);
  assert.equal(m.adicionados, 2);
  assert.equal(m.comoCopia, 1);
  assert.equal(m.clientes[0], existente);
  assert.notEqual(m.clientes[1].id, existente.id);
  assert.equal(m.clientes[1].nome, "[TESTE] Cliente A (importado)");
  assert.equal(new Set(m.clientes.map((c) => c.id)).size, 3);
});

test("duplicar fluxo: cópia independente com id novo", () => {
  const f = criarDadosExemplo().clientes[0].fluxos[0];
  const copia = duplicarFluxo(f);
  assert.notEqual(copia.id, f.id);
  assert.equal(copia.nome, `Cópia de ${f.nome}`);
  copia.atual.nodes[0].data.label = "alterado";
  assert.notEqual(f.atual.nodes[0].data.label, "alterado");
});

test("nome do arquivo de backup sem acentos nem espaços", () => {
  assert.match(nomeArquivoBackup("cliente", "[TESTE] Clínica São João"), /^expert-flow-teste-clinica-sao-joao-\d{4}-\d{2}-\d{2}\.json$/);
  assert.match(nomeArquivoBackup("tudo"), /^expert-flow-backup-\d{4}-\d{2}-\d{2}\.json$/);
});

// Os arquivos baixados mudaram de blueprint-* para expert-flow-*, mas o conteúdo não:
// o campo "app" continua o mesmo e o que foi exportado antes precisa seguir importando.
test("backup antigo (blueprint-*.json, campo app ops-blueprint-br) continua importando", () => {
  const { clientes } = criarDadosExemplo();
  const antigo = { app: "ops-blueprint-br", versao: 3, appVersao: "0.13.0", escopo: "tudo", exportadoEm: "2026-12-28T12:00:00.000Z", clientes };
  const r = lerBackup(JSON.stringify(antigo));
  assert.ok(r.ok, r.ok ? "" : r.erros.join("\n"));
  assert.deepEqual(r.valor, clientes);
  assert.equal(gerarBackup(r.valor, "tudo").app, "ops-blueprint-br");
});

test("fixtures de backup já existentes continuam importando", () => {
  for (const nome of ["backup-v02.json", "modelo-armazem-referencia.json", "modelo-cd-exemplo.json"]) {
    const r = lerBackup(readFileSync(new URL(`./fixtures/${nome}`, import.meta.url), "utf8"));
    assert.ok(r.ok, r.ok ? "" : `${nome}: ${r.erros.join("\n")}`);
  }
});

test("arquivo .obp antigo (campo app ops-blueprint-br) continua abrindo", () => {
  const cliente = criarDadosExemplo().clientes[0];
  const obp = { app: "ops-blueprint-br", tipo: "compartilhamento", versao: 3, geradoEm: "2026-12-28T12:00:00.000Z", fluxoId: cliente.fluxos[0].id, cliente };
  const r = lerPacoteTexto(JSON.stringify(obp));
  assert.ok(r.ok, r.ok ? "" : r.erros.join("\n"));
});

// A tela de erro só aparece quando o app quebra; por isso o nome é conferido no código.
test("o download de resgate usa o nome expert-flow-resgate.json", () => {
  const tela = readFileSync(new URL("../src/app/error.tsx", import.meta.url), "utf8");
  assert.match(tela, /baixarJSON\("expert-flow-resgate\.json"/);
});
