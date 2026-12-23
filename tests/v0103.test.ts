import assert from "node:assert/strict";
import { test } from "node:test";
import { criarClienteDeModelo } from "../src/lib/modelos.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { comparativoCliente } from "../src/lib/cliente.ts";
import { decomporEconomia } from "../src/lib/apresentacaoEconomia.ts";
import { tamanhoNo } from "../src/lib/elementos.ts";
import { enquadramentoLivre, ZOOM_MINIMO } from "../src/lib/lod.ts";

test("PCP separa o limite da lista do aumento de mensalidades", () => {
  const cliente = criarClienteDeModelo("pcp");
  const cmp = comparativoCliente(cliente);
  assert.ok(cmp.totalVariacoes > cmp.oportunidades.length);
  assert.equal(cmp.oportunidades.reduce((s, o) => s + o.economiaMensal, 0), 8528.5);
  const todas = comparativoCliente(cliente, cmp.totalVariacoes);
  assert.equal(todas.oportunidades.reduce((s, o) => s + o.economiaMensal, 0), 9338.5);
  assert.deepEqual(decomporEconomia(cmp.totais.atual.pessoasMensal - cmp.totais.proposto.pessoasMensal, cmp.economia),
    { pessoas: 933850, custosAdicionados: 500000, total: 433850 });
});

test("o uso por execução já consta das linhas e só entra uma vez no líquido", () => {
  const cmp = comparativoCliente(criarDadosExemplo().clientes[0]);
  const { atual, proposto } = cmp.totais;
  assert.equal(proposto.usoMensal - atual.usoMensal, 220);
  assert.equal(Math.round(cmp.oportunidades.reduce((s, o) => s + o.economiaMensal, 0)), 9380);
  assert.deepEqual(decomporEconomia(atual.pessoasMensal - proposto.pessoasMensal, cmp.economia),
    { pessoas: 960000, custosAdicionados: 62000, total: 898000 });
});

test("PCP em 1440 × 900 mantém todas as fases e atividades nos limites úteis", () => {
  const nos = criarClienteDeModelo("pcp").fluxos[0].atual.nodes;
  const width = Math.max(...nos.map(n => n.position.x + tamanhoNo(n).largura));
  const height = Math.max(...nos.map(n => n.position.y + tamanhoNo(n).altura));
  for (const painel of [0, 320, 460]) {
    const direita = 1440 - 240 - painel - 20;
    const area = { esquerda: 20, topo: 380, direita, base: 690 };
    const vp = enquadramentoLivre({ x: 0, y: 0, width, height }, [area], ZOOM_MINIMO);
    assert.ok(vp && Number.isFinite(vp.zoom));
    assert.ok(vp.x >= area.esquerda - 0.001 && vp.x + width * vp.zoom <= direita + 0.001);
    assert.ok(vp.y >= area.topo - 0.001 && vp.y + height * vp.zoom <= area.base + 0.001);
  }
});
