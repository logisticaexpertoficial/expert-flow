import { test } from "node:test";
import assert from "node:assert/strict";
import { criarElemento, novaLigacao } from "../src/lib/elementos.ts";
import { avisosDoCenario } from "../src/lib/avisos.ts";
import { resumoCenario } from "../src/lib/custos.ts";
test("elementos sem custo, saídas Sim/Não e avisos não bloqueantes", () => {
  const c = {
    nodes: ["inicio", "decisao", "fim"].map((t) =>
      criarElemento(
        t as "inicio",
        { x: 0, y: 0 },
        { nodes: [], edges: [] },
      ),
    ),
    edges: [] as NonNullable<ReturnType<typeof novaLigacao>>[],
  };
  c.nodes.forEach((n) => {
    n.data.tempoMinutos = 60;
    n.data.frequenciaMensal = 100;
    n.data.custoHoraManual = 100;
  });
  assert.equal(resumoCenario(c, { cargos: [], sistemas: [] }).totalMensal, 0);
  const e = novaLigacao(c, { source: c.nodes[1].id, target: c.nodes[2].id })!;
  assert.equal(e.data?.rotulo, "Sim");
  c.edges.push(e);
  assert.ok(
    avisosDoCenario(c, { cargos: [] }).some((a) => a.texto.includes("1 saída")),
  );
  assert.equal(novaLigacao(c, { source: e.source, target: e.target }), null);
});
