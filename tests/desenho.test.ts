import { test } from "node:test";
import assert from "node:assert/strict";
import { ALTURA_CAIXA, LARGURA_CAIXA, layoutDesenho } from "../src/lib/desenho.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";

test("desenho: normaliza posições (inclusive negativas) e liga as etapas", () => {
  const atual = criarDadosExemplo().clientes[0].fluxos[0].atual;
  const deslocado = { ...atual, nodes: atual.nodes.map((n) => ({ ...n, position: { x: n.position.x - 500, y: -300 } })) };
  const d = layoutDesenho(deslocado);
  assert.equal(d.caixas.length, 4);
  assert.ok(d.caixas.every((c) => c.x >= 0 && c.y >= 0));
  assert.equal(d.ligacoes.length, 3);
  assert.equal(d.largura, 780 + LARGURA_CAIXA + 48);
  assert.equal(d.altura, ALTURA_CAIXA + 48);
});

test("desenho: ignora ligações para etapas inexistentes e fluxo vazio", () => {
  assert.equal(layoutDesenho({ nodes: [], edges: [] }).caixas.length, 0);
  const atual = criarDadosExemplo().clientes[0].fluxos[0].atual;
  const d = layoutDesenho({ ...atual, edges: [...atual.edges, { id: "x", source: "receber", target: "apagada" }] });
  assert.equal(d.ligacoes.length, 3);
});

test("desenho: ícone central e descrição da passagem quando o conector está sem texto", () => {
  const { cargos, fluxos } = criarDadosExemplo().clientes[0];
  const { ligacoes, formas } = layoutDesenho(fluxos[0].atual, cargos);
  const [passagem, mesmoCargo] = ligacoes;
  assert.deepEqual(passagem.rotulo, {
    texto: "⇄",
    tom: null,
    soIcone: true,
    passagem: "Passagem: Recepcionista → Analista de faturamento",
  });
  assert.equal(passagem.rx, (formas[0].x + formas[0].largura + formas[1].x) / 2);
  assert.equal(passagem.ry, formas[0].y + formas[0].altura / 2);
  assert.equal(mesmoCargo.rotulo.texto, "");
  assert.equal(mesmoCargo.rotulo.passagem, undefined);
});

test("desenho: conserva o texto informado e a descrição da passagem", () => {
  const { cargos, fluxos } = criarDadosExemplo().clientes[0];
  const { atual } = fluxos[0];
  const casos = [
    { entrada: "  Não  ", texto: "NÃO", tom: "nao", soIcone: false },
    { entrada: "Revisado", texto: "Revisado", tom: null, soIcone: false },
    { entrada: "  ", texto: "⇄", tom: null, soIcone: true },
  ];
  for (const { entrada, ...esperado } of casos) {
    atual.edges[0].data = { rotulo: entrada };
    assert.deepEqual(layoutDesenho(atual, cargos).ligacoes[0].rotulo, {
      ...esperado,
      passagem: "Passagem: Recepcionista → Analista de faturamento",
    });
    assert.equal(atual.edges[0].data.rotulo, entrada);
  }
});
