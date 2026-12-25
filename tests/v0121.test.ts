import assert from "node:assert/strict";
import { test } from "node:test";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { FOLGA_CARGO_VALOR, larguraCargo, layoutDesenho, linhasCargo } from "../src/lib/desenho.ts";
import { HANDLE_DECISAO_NAO, HANDLE_ENTRADA_TOPO, HANDLE_SAIDA_BAIXO, tamanhoNo, tipoDoNo } from "../src/lib/elementos.ts";
import { formatarPercentual } from "../src/lib/formato.ts";
import { dadosComposicaoCustos, dadosPonteEconomia } from "../src/lib/graficosExecutivos.ts";
import { enquadramentoInicio, fonteRotuloElemento } from "../src/lib/lod.ts";
import { criarClienteDeModelo, MODELOS } from "../src/lib/modelos.ts";
import { composicaoCusto } from "../src/lib/painel-fluxo.ts";
import { resumoExecutivo } from "../src/lib/relatorio.ts";
import { caixaRotuloElemento, distanciaTrechos, rotasDoFluxo, type Caixa, type Lado, type PedidoRota, type Ponto } from "../src/lib/rotaAresta.ts";
import type { Cenario } from "../src/lib/tipos.ts";

const expedicao = () => criarClienteDeModelo("expedicao");

/** Pontas e caixas como o canvas as mede no PCP, com os nomes fora das formas. */
function medir(cenario: Cenario, fonte: number) {
  const tipos = new Map(cenario.nodes.map((n) => [n.id, tipoDoNo(n)]));
  const cards = new Map(cenario.nodes.filter((n) => tipoDoNo(n) !== "raia").map((n) => {
    const t = tipoDoNo(n);
    const [w, h] = t === "etapa" ? [208, 175] : t === "decisao" ? [104, 104] : [56, 56];
    return [n.id, { left: n.position.x, top: n.position.y, right: n.position.x + w, bottom: n.position.y + h } as Caixa];
  }));
  const rotulos = cenario.nodes.flatMap((n) => {
    const t = tipoDoNo(n);
    return t === "decisao" || t === "inicio" || t === "fim" ? [caixaRotuloElemento(t, n.data.label, cards.get(n.id)!, fonte)] : [];
  });
  const alca = (id: string, lado: Lado): Ponto => {
    const c = cards.get(id)!;
    const x = (c.left + c.right) / 2, y = (c.top + c.bottom) / 2;
    if (lado === "left") return { x: c.left - 8, y };
    if (lado === "right") return { x: c.right + 8, y };
    const fora = tipos.get(id) === "decisao" ? 8 : 17;
    return { x, y: lado === "top" ? c.top - fora : c.bottom + fora };
  };
  const pedidos: PedidoRota[] = cenario.edges.map((e) => {
    const ladoOrigem: Lado = e.sourceHandle === HANDLE_SAIDA_BAIXO || e.sourceHandle === HANDLE_DECISAO_NAO ? "bottom" : "right";
    const ladoDestino: Lado = e.targetHandle === HANDLE_ENTRADA_TOPO ? "top" : "left";
    return { id: e.id, source: e.source, target: e.target, retorno: e.data?.tipo === "retorno", origem: alca(e.source, ladoOrigem), ladoOrigem, destino: alca(e.target, ladoDestino), ladoDestino };
  });
  return { cards, pedidos, rotulos };
}

const trechos = (pontos: Ponto[]) => pontos.slice(1).map((b, i) => [pontos[i], b] as const);
const cruza = ([a, b]: readonly [Ponto, Ponto], c: Caixa) =>
  Math.max(a.x, b.x) > c.left && Math.min(a.x, b.x) < c.right && Math.max(a.y, b.y) > c.top && Math.min(a.y, b.y) < c.bottom;

/** Zoom do enquadramento do PCP em cada largura de tela (medido no navegador; o e2e confere na tela real). */
const ZOOM_PCP = { 1280: 0.38, 1366: 0.406, 1440: 0.406, 1920: 0.59 };

test("desenho do PDF: cargo em 2 linhas com valor em R$ ganha folga de pelo menos 2 pt", () => {
  let emDuasLinhas = 0;
  for (const nome of ["atual", "proposto"] as const) {
    const cliente = expedicao();
    const cenario = cliente.fluxos[0][nome]!;
    const com = layoutDesenho(cenario, cliente.cargos);
    const sem = layoutDesenho(cenario, cliente.cargos, false);
    // A4 deitado: 269 mm de largura útil, em pontos por unidade do desenho.
    const ptPorUnidade = (269 * 72) / 25.4 / com.largura;
    for (const f of com.formas.filter((f) => f.tipo === "etapa")) {
      const cargo = linhasCargo(cliente.cargos.find((c) => c.id === f.node.data.cargoId)?.nome ?? "Sem cargo", larguraCargo(f.largura, f.node.data.sistemaIds?.length ?? 0));
      const semCusto = sem.formas.find((s) => s.id === f.id)!;
      if (cargo.linhas.length < 2) {
        assert.equal(f.altura, semCusto.altura, f.id);
        continue;
      }
      emDuasLinhas++;
      assert.equal(f.altura, semCusto.altura + FOLGA_CARGO_VALOR, f.id);
      // 2ª linha do cargo em 62 (+ 1/4 da fonte para os descendentes); "R$" começa 0,8 da fonte acima da base.
      const fim = 62 + f.tituloForma.deslocamento + cargo.fonte * 0.25;
      const topoValor = f.altura - 10 - 12 * 0.8;
      assert.ok((topoValor - fim) * ptPorUnidade >= 2, `${f.id}: ${((topoValor - fim) * ptPorUnidade).toFixed(1)} pt`);
    }
  }
  assert.ok(emDuasLinhas > 0);
});

test("roteador: nenhuma linha risca nome de Decisão, início ou fim, em todos os modelos", () => {
  const falhas: string[] = [];
  for (const m of MODELOS) {
    for (const f of criarClienteDeModelo(m.id).fluxos) {
      for (const [nome, cenario] of [["atual", f.atual], ["proposto", f.proposto]] as const) {
        if (!cenario) continue;
        for (const zoom of Object.values(ZOOM_PCP)) {
          const { cards, pedidos, rotulos } = medir(cenario, fonteRotuloElemento(zoom));
          for (const [id, pontos] of rotasDoFluxo(pedidos, cards, rotulos)) {
            if (trechos(pontos).some((t) => rotulos.some((r) => cruza(t, r)))) falhas.push(`${m.id}/${nome}: ${id} (zoom ${zoom})`);
          }
        }
      }
    }
  }
  assert.deepEqual(falhas, []);
});

test("roteador: PCP com 8 px na tela entre conectores sem ponta comum, inclusive nos cantos", () => {
  const f = criarClienteDeModelo("pcp").fluxos[0];
  for (const [largura, zoom] of Object.entries(ZOOM_PCP)) {
    for (const [nome, cenario] of [["atual", f.atual], ["proposto", f.proposto!]] as const) {
      const { cards, pedidos, rotulos } = medir(cenario, fonteRotuloElemento(zoom));
      const rotas = rotasDoFluxo(pedidos, cards, rotulos);
      pedidos.forEach((a, i) => pedidos.slice(i + 1).forEach((b) => {
        if (a.source === b.source || a.target === b.target) return;
        const menor = Math.min(...trechos(rotas.get(a.id)!).flatMap((m) => trechos(rotas.get(b.id)!).map((n) => distanciaTrechos(m, n)))) * zoom;
        assert.ok(menor >= 8, `${largura}/${nome}: ${a.id} × ${b.id} = ${menor.toFixed(1)} px`);
      }));
    }
  }
});

test("distância entre trechos: cantos próximos contam, cruzamento franco não", () => {
  const h = [{ x: 0, y: 0 }, { x: 100, y: 0 }] as const;
  assert.equal(distanciaTrechos(h, [{ x: 104, y: 3 }, { x: 104, y: 60 }]), 5);
  assert.equal(distanciaTrechos(h, [{ x: 50, y: -60 }, { x: 50, y: 60 }]), 50);
});

test("mapa no celular: abre no evento de início com pelo menos 2 atividades inteiras", () => {
  const cliente = expedicao();
  for (const cenario of [cliente.fluxos[0].atual, cliente.fluxos[0].proposto!]) {
    const nos = cenario.nodes.filter((n) => tipoDoNo(n) !== "raia").map((n) => {
      const t = tamanhoNo(n);
      return { x: n.position.x, y: n.position.y, width: t.largura, height: t.altura, tipo: tipoDoNo(n) };
    });
    const vp = enquadramentoInicio(nos, { x: 0, y: 0, width: 2280, height: 440 }, 390, 80)!;
    const tela = (c: (typeof nos)[number]) => [vp.x + c.x * vp.zoom, vp.x + (c.x + c.width) * vp.zoom];
    const inicio = tela(nos.find((n) => n.tipo === "inicio")!);
    assert.ok(inicio[0] >= 0 && inicio[0] < 40, `início em ${inicio[0]}`);
    assert.ok(nos.filter((n) => n.tipo === "etapa" && tela(n)[0] >= 0 && tela(n)[1] <= 390).length >= 2);
    assert.ok(nos.every((n) => tela(n)[0] >= 390 || tela(n)[1] <= 390), "card cortado");
    // O cabeçalho lateral da fase termina 8 unidades antes do primeiro elemento (no máximo 280).
    assert.ok(vp.x + 280 * vp.zoom <= 0, "cabeçalho no primeiro quadro");
  }
});

test("relatório: recorte 5 de 6, Pessoas nos gráficos e equipamentos com o mesmo percentual", () => {
  const cliente = expedicao();
  const fluxo = cliente.fluxos[0];
  const r = resumoExecutivo(fluxo, cliente);
  assert.equal(`${r.oportunidades.length} de ${r.totalManuaisHibridas} atividades manuais ou híbridas`, "5 de 6 atividades manuais ou híbridas");

  const comp = compararCenarios(fluxo.atual, fluxo.proposto!, cliente);
  const nomes = [...dadosPonteEconomia(comp).degraus.map((d) => d.nome), ...dadosComposicaoCustos(comp.atual).flatMap((b) => b.fatias.map((f) => f.nome))];
  assert.ok(nomes.includes("Pessoas"));
  assert.ok(!nomes.includes("Gente"));

  for (const cenario of [fluxo.atual, fluxo.proposto!]) {
    const resumo = resumoCenario(cenario, cliente);
    const [barra] = dadosComposicaoCustos(resumo);
    const noGrafico = barra.fatias.find((f) => f.nome === "Equipamentos")!.percentual;
    const naTabela = composicaoCusto(resumo).find((p) => p.id === "equipamentos")!.percentual;
    assert.equal(formatarPercentual(noGrafico), formatarPercentual(naTabela));
    assert.equal(barra.fatias.reduce((s, f) => s + Math.round(f.percentual * 10), 0), 1000);
  }
});

test("custos de referência da Expedição intactos", () => {
  const cliente = expedicao();
  const { atual, proposto } = cliente.fluxos[0];
  const c = compararCenarios(atual, proposto!, cliente);
  assert.equal(c.atual.totalMensal.toFixed(2), "33197.40");
  assert.equal(c.proposto.totalMensal.toFixed(2), "30507.42");
  assert.equal(c.resultadoLiquidoMensal.toFixed(2), "2689.98");
});
