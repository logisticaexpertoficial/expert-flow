import assert from "node:assert/strict";
import { test } from "node:test";
import { HANDLE_DECISAO_NAO, HANDLE_ENTRADA_TOPO, HANDLE_SAIDA_BAIXO, tipoDoNo } from "../src/lib/elementos.ts";
import { layoutDesenho, limitesRotulo, type Limites } from "../src/lib/desenho.ts";
import { criarClienteDeModelo, MODELOS } from "../src/lib/modelos.ts";
import { blocosA4 } from "../src/lib/recortesDesenho.ts";
import type { Cenario } from "../src/lib/tipos.ts";

function contem(area: Limites, caixa: Limites) {
  assert.ok(area.x <= caixa.x && area.y <= caixa.y);
  assert.ok(area.x + area.largura >= caixa.x + caixa.largura);
  assert.ok(area.y + area.altura >= caixa.y + caixa.altura);
}

test("eventos dos modelos preservam palavras e cabem no desenho e nos detalhes", () => {
  const nomes = new Set<string>();
  for (const modelo of MODELOS) {
    for (const fluxo of criarClienteDeModelo(modelo.id).fluxos) {
      for (const cenario of [fluxo.atual, fluxo.proposto]) {
        if (!cenario) continue;
        const { formas, largura, altura, ligacoes } = layoutDesenho(cenario);
        const partes = blocosA4(formas, largura, altura, ligacoes);
        for (const f of formas) {
          if (f.tipo !== "inicio" && f.tipo !== "fim") continue;
          const nome = f.tituloForma.linhas.join(" ");
          assert.equal(nome, f.node.data.label);
          nomes.add(nome);
          assert.ok(f.legenda);
          // Nos modelos prontos a legenda continua centralizada abaixo do círculo.
          assert.equal(f.legenda.x + f.legenda.largura / 2, f.x + f.largura / 2);
          assert.equal(f.legenda.y, f.y + f.altura + 5);
          contem({ x: 0, y: 0, largura, altura }, f.legenda);
          if (partes.length) contem(partes.find(p => p.ids.includes(f.id))!, f.legenda);
        }
      }
    }
  }
  assert.ok(nomes.has("Volumes embalados") && nomes.has("Caminhão liberado"));
});

const dentro = (area: Limites, caixa: Limites) =>
  area.x <= caixa.x && area.y <= caixa.y &&
  area.x + area.largura >= caixa.x + caixa.largura && area.y + area.altura >= caixa.y + caixa.altura;

test("SIM e NÃO pertencem só ao bloco do losango, que não cresce nos destinos", () => {
  const { formas, largura, altura, ligacoes } = layoutDesenho(criarClienteDeModelo("expedicao").fluxos[0].atual);
  const losango = formas.find(f => f.tipo === "decisao")!;
  const saidas = ligacoes.filter(l => l.origemId === losango.id);
  assert.deepEqual(saidas.map(l => l.rotulo.texto).sort(), ["NÃO", "SIM"]);
  saidas.find(l => l.rotulo.texto === "NÃO")!.ry = losango.y - 22;
  const partes = blocosA4(formas, largura, altura, ligacoes);
  const origem = partes.find(p => p.ids.includes(losango.id))!;
  for (const l of saidas) {
    contem(origem, limitesRotulo(l));
    assert.deepEqual(partes.filter(p => p.idsRotulos.includes(l.id)), [origem]);
    const destino = partes.find(p => p.ids.includes(l.destinoId))!;
    if (destino !== origem) {
      // Sem a ligação rotulada, o bloco de destino tem exatamente o mesmo tamanho.
      const sem = blocosA4(formas, largura, altura, ligacoes.filter(o => o !== l))
        .find(p => p.ids.includes(l.destinoId))!;
      assert.deepEqual([destino.x, destino.y, destino.largura, destino.altura], [sem.x, sem.y, sem.largura, sem.altura]);
    }
  }
});

test("nos modelos prontos os detalhes respeitam 550x450 sem cortar rótulos próprios", () => {
  for (const modelo of MODELOS) {
    for (const fluxo of criarClienteDeModelo(modelo.id).fluxos) {
      for (const cenario of [fluxo.atual, fluxo.proposto]) {
        if (!cenario) continue;
        const { formas, largura, altura, ligacoes } = layoutDesenho(cenario);
        const partes = blocosA4(formas, largura, altura, ligacoes);
        for (const p of partes) {
          const onde = `${modelo.id}/${fluxo.nome}: ${p.largura}x${p.altura}`;
          assert.ok(p.largura <= 550 && p.altura <= 450, onde);
          for (const l of ligacoes) {
            if (!l.rotulo.texto || l.rotulo.soIcone || !p.ids.includes(l.origemId)) continue;
            assert.ok(p.idsRotulos.includes(l.id) && dentro(p, limitesRotulo(l)), `${onde} corta ${l.rotulo.texto}`);
          }
        }
        if (partes.length) {
          for (const l of ligacoes.filter(l => l.rotulo.texto)) {
            const donos = partes.filter(p => p.idsRotulos.includes(l.id));
            assert.equal(donos.length, 1);
            assert.ok(dentro(donos[0], limitesRotulo(l)));
          }
        }
      }
    }
  }
});

function cenarioEvento(saida: string | null, entradaTopo = false): Cenario {
  const base = criarClienteDeModelo("expedicao").fluxos[0].atual;
  const inicio = base.nodes.find(n => tipoDoNo(n) === "inicio")!;
  const etapa = base.nodes.find(n => tipoDoNo(n) === "etapa")!;
  const no = (n: typeof inicio, id: string, x: number, y: number) => ({ ...n, id, position: { x, y } });
  return {
    ...base,
    nodes: [
      no({ ...inicio, data: { ...inicio.data, label: "Volumes embalados" } }, "i", 0, 0),
      // Sem saída por baixo, o destino fica à direita (a ligação sai pela lateral).
      no(etapa, "baixo", saida ? 0 : 300, 260),
      no(etapa, "cima", 0, -260),
    ],
    edges: [
      { id: "s", source: "i", target: "baixo", sourceHandle: saida },
      ...(entradaTopo ? [{ id: "e", source: "cima", target: "i", targetHandle: HANDLE_ENTRADA_TOPO }] : []),
    ],
  };
}

/** Verdadeiro se algum trecho do conector passa por dentro da caixa. */
function atravessa(d: string, c: Limites) {
  const n = d.match(/-?[\d.]+/g)!.map(Number);
  for (let i = 0; i + 3 < n.length; i += 2) {
    const [x0, y0, x1, y1] = n.slice(i, i + 4);
    if (Math.max(x0, x1) > c.x && Math.min(x0, x1) < c.x + c.largura &&
      Math.max(y0, y1) > c.y && Math.min(y0, y1) < c.y + c.altura) return true;
  }
  return false;
}

function cenarioCom(
  nos: [string, "inicio" | "fim" | "decisao" | "etapa", string, number, number][],
  edges: Cenario["edges"],
): Cenario {
  const base = criarClienteDeModelo("expedicao").fluxos[0].atual;
  return {
    ...base,
    nodes: nos.map(([id, tipo, label, x, y]) => {
      const n = base.nodes.find(o => tipoDoNo(o) === tipo)!;
      return { ...n, id, position: { x, y }, data: { ...n.data, label } };
    }),
    edges,
  };
}

for (const [nome, evento, cenario] of [
  ["Fim abaixo da Decisão, ligado pelo NÃO", "f", cenarioCom(
    [["d", "decisao", "Pedido aprovado?", 0, 0], ["f", "fim", "Pedido recusado", 0, 220]],
    [{ id: "n", source: "d", target: "f", sourceHandle: HANDLE_DECISAO_NAO }],
  )],
  ["retorno ao Fim vindo da direita", "f", cenarioCom(
    [["f", "fim", "Pedido recusado pelo financeiro", 0, 0], ["e", "etapa", "Revisar pedido", 320, 0]],
    [{ id: "r", source: "e", target: "f" }],
  )],
  ["saída lateral do Início voltando para bloco abaixo", "i", cenarioCom(
    [["i", "inicio", "Volumes embalados e conferidos", 0, 0], ["e", "etapa", "Conferir volumes", 0, 180]],
    [{ id: "s", source: "i", target: "e" }],
  )],
] as const) {
  test(`legenda do evento não é atravessada: ${nome}`, () => {
    // O bloco distante deixa o desenho largo o bastante para ter blocos de detalhe.
    const longe = { ...cenario.nodes.find(n => n.id !== evento)!, id: "longe", position: { x: 900, y: 0 } };
    for (const c of [cenario, { ...cenario, nodes: [...cenario.nodes, longe] }]) {
      const { formas, largura, altura, ligacoes } = layoutDesenho(c);
      const legenda = formas.find(f => f.id === evento)!.legenda!;
      assert.equal(ligacoes.length, 1);
      for (const l of ligacoes) assert.ok(!atravessa(l.d, legenda), `${l.id}: ${l.d} ${JSON.stringify(legenda)}`);
      for (const f of formas) {
        assert.ok(legenda.x >= f.x + f.largura || legenda.x + legenda.largura <= f.x ||
          legenda.y >= f.y + f.altura || legenda.y + legenda.altura <= f.y, `legenda sobre ${f.id}`);
      }
      contem({ x: 0, y: 0, largura, altura }, legenda);
      const partes = blocosA4(formas, largura, altura, ligacoes);
      if (c !== cenario) assert.ok(partes.length);
      if (partes.length) contem(partes.find(p => p.ids.includes(evento))!, legenda);
    }
  });
}

for (const [nome, saida, topo] of [
  ["saída por baixo", HANDLE_SAIDA_BAIXO, false],
  ["entrada por cima", null, true],
  ["saída por baixo e entrada por cima", HANDLE_SAIDA_BAIXO, true],
] as const) {
  test(`legenda do Início não é atravessada: ${nome}`, () => {
    const { formas, largura, altura, ligacoes } = layoutDesenho(cenarioEvento(saida, topo));
    const inicio = formas.find(f => f.id === "i")!;
    const legenda = inicio.legenda!;
    for (const l of ligacoes) assert.ok(!atravessa(l.d, legenda), `${l.id}: ${l.d}`);
    contem({ x: 0, y: 0, largura, altura }, legenda);
    const partes = blocosA4(formas, largura, altura, ligacoes);
    assert.ok(partes.length);
    contem(partes.find(p => p.ids.includes("i"))!, legenda);
    if (saida && !topo) assert.ok(legenda.y + legenda.altura <= inicio.y);
    if (!saida) assert.ok(legenda.y >= inicio.y + inicio.altura);
  });
}
