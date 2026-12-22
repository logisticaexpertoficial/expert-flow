import { test } from "node:test";
import assert from "node:assert/strict";
import { economiaDoProposto, composicaoCusto } from "../src/lib/painel-fluxo.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";

test("economia usa o Atual como base, incluindo aumento, igualdade e base zero", () => {
  assert.deepEqual(economiaDoProposto(100, 60), { mensal: 40, percentual: 40 });
  assert.deepEqual(economiaDoProposto(100, 120), { mensal: -20, percentual: -20 });
  assert.deepEqual(economiaDoProposto(100, 100), { mensal: 0, percentual: 0 });
  assert.deepEqual(economiaDoProposto(0, 50), { mensal: -50, percentual: null });
  assert.deepEqual(economiaDoProposto(0, 0), { mensal: 0, percentual: null });
});

test("barra inclui assinaturas sem ratear e fecha com o total", () => {
  const cliente = criarDadosExemplo().clientes[0];
  const r = resumoCenario(cliente.fluxos[0].proposto!, cliente);
  const partes = composicaoCusto(r);
  assert.ok(Math.abs(partes.reduce((s, p) => s + p.mensal, 0) - r.totalMensal) < 0.001);
  assert.ok(Math.abs(partes.reduce((s, p) => s + p.percentual, 0) - 100) < 0.001);
  assert.equal(partes.find((p) => p.id === "assinaturas")?.mensal, r.sistemasMensal);
  // v0.5.6: equipamentos vinculados entram como parte própria (impressora: 2 × 132 h × 120/176).
  assert.ok(Math.abs(partes.find((p) => p.id === "equipamentos")!.mensal - 180) < 1e-9);
  const vazio = composicaoCusto(resumoCenario({ nodes: [], edges: [] }, cliente));
  assert.ok(vazio.every((p) => p.percentual === 0));
});
