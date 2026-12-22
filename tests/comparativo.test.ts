import { test } from "node:test";
import assert from "node:assert/strict";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { criarProposto } from "../src/lib/operacoes.ts";

const perto = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≈ ${b}`);

function exemplo() {
  const cliente = criarDadosExemplo().clientes[0];
  return { cliente, fluxo: cliente.fluxos[0] };
}

test("comparativo do exemplo: economia, horas e sistemas", () => {
  const { cliente, fluxo } = exemplo();
  assert.ok(fluxo.proposto);
  const c = compararCenarios(fluxo.atual, fluxo.proposto, cliente);
  // Pessoas — Atual: 2.333,33 + 8.000 + 4.266,67 + 600 = 15.200 ; Proposto: 2.333,33 + 1.600 + 1.066,67 + 600 = 5.600
  perto(c.atual.pessoasMensal, 15200);
  perto(c.proposto.pessoasMensal, 5600);
  perto(c.economiaPessoasMensal, 9600);
  perto(c.economiaPessoasAnual, 115200);
  perto(c.horasLiberadasMes, 224 - 104);
  // Uso do robô (R$ 0,50): lançar 400× + exceções 40× = R$ 220/mês, só no proposto.
  perto(c.proposto.usoMensal, 220);
  perto(c.economiaUsoMensal, -220);
  // Proposto adiciona o robô (R$ 400/mês) e mantém o ERP (R$ 600/mês).
  assert.deepEqual(c.sistemasNovos.map((f) => f.id), ["sis-robo"]);
  assert.deepEqual(c.sistemasRemovidos, []);
  perto(c.economiaSistemasMensal, -400);
  // Total: atual 15.200 + 600 = 15.800 ; proposto 5.600 + 220 + 1.000 = 6.820
  perto(c.resultadoLiquidoMensal, 8980);
  perto(c.resultadoLiquidoAnual, 107760);
});

test("comparativo do exemplo: diferença por etapa", () => {
  const { cliente, fluxo } = exemplo();
  assert.ok(fluxo.proposto);
  const c = compararCenarios(fluxo.atual, fluxo.proposto, cliente);
  const status = Object.fromEntries(c.etapas.map((e) => [e.id, e.status]));
  assert.deepEqual(status, { receber: "igual", conferir: "removida", lancar: "alterada", aprovar: "igual", excecoes: "nova" });

  const conferir = c.etapas.find((e) => e.id === "conferir");
  perto(conferir?.economiaMensal ?? 0, 8000);
  assert.equal(conferir?.proposto, null);

  const lancar = c.etapas.find((e) => e.id === "lancar");
  assert.ok(lancar?.mudancas.includes("tempo 8 → 3 min"));
  assert.ok(lancar?.mudancas.some((m) => m.startsWith("sistemas")));
  perto(lancar?.economiaMensal ?? 0, 4266.67 - 1600 - 200);

  const nova = c.etapas.find((e) => e.id === "excecoes");
  perto(nova?.economiaMensal ?? 0, -1066.67 - 20);
  assert.equal(nova?.atual, null);

  // A soma das diferenças por etapa fecha com a economia de pessoas + uso.
  perto(c.etapas.reduce((s, e) => s + e.economiaMensal, 0), c.economiaPessoasMensal + c.economiaUsoMensal);
});

test("proposto recém-criado é igual ao atual (economia zero)", () => {
  const { cliente, fluxo } = exemplo();
  const f = criarProposto({ ...fluxo, proposto: null });
  assert.ok(f.proposto);
  assert.notEqual(f.proposto, f.atual);
  const c = compararCenarios(f.atual, f.proposto, cliente);
  assert.equal(c.economiaPessoasMensal, 0);
  assert.equal(c.resultadoLiquidoMensal, 0);
  assert.ok(c.etapas.every((e) => e.status === "igual"));
  // Editar o proposto não altera o atual.
  f.proposto.nodes[0].data.tempoMinutos = 1;
  assert.equal(f.atual.nodes[0].data.tempoMinutos, 10);
});

test("mudança de custo/hora via cargo e de modo aparecem como alterada", () => {
  const { cliente, fluxo } = exemplo();
  const f = criarProposto(fluxo);
  assert.ok(f.proposto);
  f.proposto.nodes[0].data.cargoId = "cargo-analista";
  f.proposto.nodes[0].data.modo = "automatica";
  const c = compararCenarios(f.atual, f.proposto, cliente);
  const e = c.etapas.find((x) => x.id === "receber");
  assert.equal(e?.status, "alterada");
  assert.ok(e?.mudancas.some((m) => m.startsWith("cargo")));
  assert.ok(e?.mudancas.includes("custo/hora 35 → 80"));
  assert.ok(e?.mudancas.includes("modo Manual → Automática"));
});
