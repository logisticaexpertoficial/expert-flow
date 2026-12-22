import { test } from "node:test";
import assert from "node:assert/strict";
import { colar, copiarSelecao, duplicarSelecao } from "../src/lib/copiarColar.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { criarClienteDeModelo } from "../src/lib/modelos.ts";
import type { Cenario, EtapaNode } from "../src/lib/tipos.ts";

function base() {
  const c = criarClienteDeModelo("armazem");
  const f = [...c.fluxos].sort((a, b) => b.atual.nodes.length - a.atual.nodes.length).find((x) => x.atual.nodes.filter((n) => n.type === "etapa").length >= 3)!;
  const cen: Cenario = structuredClone(f.atual);
  return { c, f, cen };
}
const marcar = (cen: Cenario, ids: string[]): Cenario => ({ ...cen, nodes: cen.nodes.map((n) => ({ ...n, selected: ids.includes(n.id) })) });

test("F5: copiar sem seleção devolve null; fase (raia) nunca é copiada", () => {
  const { c, cen } = base();
  assert.equal(copiarSelecao(marcar(cen, []), c.id), null);
  const raia = cen.nodes.find((n) => n.type === "raia");
  if (raia) assert.equal(copiarSelecao(marcar(cen, [raia.id]), c.id), null);
});

test("F5: copiar leva só as ligações com as duas pontas na seleção", () => {
  const { c, cen } = base();
  const ativ = cen.nodes.filter((n) => n.type === "etapa");
  const e = cen.edges.find((x) => ativ.some((n) => n.id === x.source) && ativ.some((n) => n.id === x.target))!;
  const area = copiarSelecao(marcar(cen, [e.source, e.target]), c.id)!;
  assert.equal(area.nodes.length, 2);
  assert.ok(area.edges.length >= 1 && area.edges.every((x) => [e.source, e.target].includes(x.source) && [e.source, e.target].includes(x.target)));
  const so1 = copiarSelecao(marcar(cen, [e.source]), c.id)!;
  assert.equal(so1.edges.length, 0);
});

test("F5: colar cria ids novos, remapeia ligações, desloca, seleciona só a cópia e não altera o original", () => {
  const { c, cen } = base();
  const ativ = cen.nodes.filter((n) => n.type === "etapa");
  const e = cen.edges.find((x) => ativ.some((n) => n.id === x.source) && ativ.some((n) => n.id === x.target))!;
  const sel = marcar(cen, [e.source, e.target]);
  const antes = JSON.stringify(sel);
  const area = copiarSelecao(sel, c.id)!;
  const r = colar(sel, area, c.id);
  assert.equal(JSON.stringify(sel), antes, "cenário de entrada intacto");
  assert.equal(r.cenario.nodes.length, sel.nodes.length + 2);
  assert.equal(new Set(r.cenario.nodes.map((n) => n.id)).size, r.cenario.nodes.length, "ids únicos");
  const novos = r.cenario.nodes.filter((n) => r.idsNovos.includes(n.id));
  assert.ok(novos.every((n) => n.selected));
  assert.ok(r.cenario.nodes.filter((n) => !r.idsNovos.includes(n.id)).every((n) => !n.selected));
  const orig = sel.nodes.find((n) => n.id === e.source)!;
  const copia = novos.find((n) => n.data.label === orig.data.label)!;
  assert.equal(copia.position.x, orig.position.x + 40);
  const novasLig = r.cenario.edges.slice(sel.edges.length);
  assert.ok(novasLig.length >= 1 && novasLig.every((l) => r.idsNovos.includes(l.source) && r.idsNovos.includes(l.target)));
  assert.equal(r.area.colagens, 1);
  // Segunda colagem desloca mais (não empilha).
  const r2 = colar(r.cenario, r.area, c.id);
  const copia2 = r2.cenario.nodes.filter((n) => r2.idsNovos.includes(n.id)).find((n) => n.data.label === orig.data.label)!;
  assert.equal(copia2.position.x, orig.position.x + 80);
});

test("F5: duplicar soma o custo da atividade copiada (motor intacto) e a cópia mantém os vínculos no mesmo cliente", () => {
  const { c, f, cen } = base();
  const a = cen.nodes.find((n) => n.type === "etapa" && n.data.cargoId && n.data.tempoMinutos > 0 && n.data.frequenciaMensal > 0)!;
  const sel = marcar(cen, [a.id]);
  const r = duplicarSelecao(sel, c.id)!;
  const antes = resumoCenario({ ...sel, nodes: sel.nodes.map((n) => ({ ...n, selected: false })) }, c, undefined, "atual");
  const depois = resumoCenario(r.cenario, c, undefined, "atual");
  assert.ok(Math.abs(depois.pessoasMensal - (antes.pessoasMensal + antes.etapas.find((e) => e.id === a.id)!.pessoasMensal)) < 1e-6);
  const copia = r.cenario.nodes.find((n) => n.id === r.idsNovos[0])!;
  assert.equal(copia.data.cargoId, a.data.cargoId);
  assert.ok(f.id);
});

test("F5: colar em OUTRO cliente desvincula cargo/sistema/recurso (ids são locais ao cliente) sem apagar tempo e frequência", () => {
  const { c, cen } = base();
  const a = cen.nodes.find((n) => n.type === "etapa" && n.data.cargoId)!;
  const area = copiarSelecao(marcar(cen, [a.id]), c.id)!;
  const r = colar({ nodes: [], edges: [] }, area, "outro-cliente");
  const copia = r.cenario.nodes[0] as EtapaNode;
  assert.equal(copia.data.cargoId, null);
  assert.deepEqual(copia.data.sistemaIds, []);
  assert.equal(copia.data.tempoMinutos, a.data.tempoMinutos);
  assert.equal(copia.data.frequenciaMensal, a.data.frequenciaMensal);
  assert.equal(copia.data.label, a.data.label);
});

test("F5: a cópia não herda a sugestão aplicada do original", () => {
  const { c, cen } = base();
  const a = cen.nodes.find((n) => n.type === "etapa")!;
  a.data.sugestaoAplicada = { id: "s", titulo: "t", antes: { tempoMinutos: 9, modo: "manual" } };
  const r = duplicarSelecao(marcar(cen, [a.id]), c.id)!;
  assert.equal(r.cenario.nodes.find((n) => n.id === r.idsNovos[0])!.data.sugestaoAplicada, null);
  assert.ok(r.cenario.nodes.find((n) => n.id === a.id)!.data.sugestaoAplicada, "original preserva");
});

import { acaoDeEdicao } from "../src/lib/copiarColar.ts";
test("F5: atalhos — Ctrl/Cmd+C/V/D; nada em campo de texto, com Shift ou Alt", () => {
  const e = (key: string, o: Partial<Parameters<typeof acaoDeEdicao>[0]> = {}) => acaoDeEdicao({ key, ctrlKey: true, metaKey: false, shiftKey: false, altKey: false, emCampoDeTexto: false, ...o });
  assert.equal(e("c"), "copiar");
  assert.equal(e("V"), "colar");
  assert.equal(e("d"), "duplicar");
  assert.equal(e("d", { ctrlKey: false, metaKey: true }), "duplicar");
  assert.equal(e("c", { emCampoDeTexto: true }), null);
  assert.equal(e("v", { shiftKey: true }), null);
  assert.equal(e("d", { altKey: true }), null);
  assert.equal(e("d", { ctrlKey: false }), null);
  assert.equal(e("z"), null);
});
