import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarElemento } from "../src/lib/elementos.ts";
import { criarFluxo, criarCliente } from "../src/lib/operacoes.ts";
import { criarFluxoDoSubprocesso } from "../src/lib/criarSubprocesso.ts";
import { expandirPtBR } from "./fontePtBR.ts";

const canvas = expandirPtBR(readFileSync(new URL("../src/components/WorkflowCanvas.tsx", import.meta.url), "utf8"));
const noElemento = expandirPtBR(readFileSync(new URL("../src/components/NoElemento.tsx", import.meta.url), "utf8"));

function pai(label: string) {
  const c = criarCliente("Cliente");
  const f = criarFluxo("Faturamento");
  c.fluxos = [f];
  const n = criarElemento("subprocesso", { x: 0, y: 0 }, f.atual);
  n.data.label = label;
  f.atual.nodes.push(n);
  return { c, f, n };
}

test("fluxo filho de subprocesso com nome genérico herda o nome do fluxo pai", () => {
  const { c, f, n } = pai("Subprocesso");
  const novo = criarFluxoDoSubprocesso(c, f.id, "atual", n.id);
  assert.equal(novo.fluxos[1].nome, "Subprocesso de Faturamento");
});

test("fluxo filho com nome próprio mantém o nome do card", () => {
  const { c, f, n } = pai("Conferir");
  assert.equal(criarFluxoDoSubprocesso(c, f.id, "atual", n.id).fluxos[1].nome, "Conferir");
});

test("subprocesso vazio: ações com rótulos claros no card e dica no canvas vazio", () => {
  assert.match(noElemento, /Escolher fluxo existente/);
  assert.match(noElemento, /Criar fluxo novo/);
  assert.match(canvas, /data-testid="canvas-vazio"/);
});
