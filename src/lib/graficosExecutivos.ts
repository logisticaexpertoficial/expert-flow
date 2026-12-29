import type { Comparativo } from "./comparativo.ts";
import type { ContextoCusto, ResumoCenario } from "./custos.ts";
import { tipoDoNo } from "./elementos.ts";
import { rollupFases } from "./fases.ts";
import { retornoDoInvestimento } from "./retorno.ts";
import { mesesRetorno } from "./i18n/calculo.ts";
import { t as tr } from "./i18n/index.ts";
import type { Cenario } from "./tipos.ts";

// Trabalhar em centavos evita acumular erro de ponto flutuante nos degraus.
const decimal = new Intl.NumberFormat("pt-BR", {
  useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const centavos = (valor: number) => Number(decimal.format(valor).replace(",", ""));

export function dadosPonteEconomia(c: Comparativo) {
  const atual = centavos(c.atual.totalMensal);
  const proposto = centavos(c.proposto.totalMensal);
  const categorias = [
    { nome: tr("grafico.pessoas"), delta: -c.economiaPessoasMensal },
    { nome: tr("grafico.usoSistemas"), delta: -c.economiaUsoMensal },
    { nome: tr("grafico.mensalidades"), delta: -c.economiaSistemasMensal },
    { nome: tr("composicao.equipamentos"), delta: -c.economiaEquipamentosMensal },
  ];
  let saldo = atual;
  const degraus = categorias.map(({ nome, delta }) => {
    const inicio = saldo;
    const valor = centavos(delta);
    saldo += valor;
    return { nome, inicio, fim: saldo, valor };
  }).filter(d => d.valor !== 0);
  const residuo = proposto - saldo;
  if (residuo !== 0) {
    degraus.push({ nome: tr("grafico.arredondamento"),inicio: saldo, fim: proposto, valor: residuo });
  }
  return { atual, degraus, proposto };
}

export function dadosRankingEconomia(c: Comparativo) {
  const itens = c.etapas.filter(e => e.economiaMensal !== 0)
    .sort((a, b) => Math.abs(b.economiaMensal) - Math.abs(a.economiaMensal))
    .map(e => ({ nome: e.nome, valor: e.economiaMensal }));
  const principais = itens.slice(0, 6);
  if (itens.length > 6) principais.push({ nome: tr("grafico.demais"),valor: itens.slice(6).reduce((s, e) => s + e.valor, 0) });
  return principais;
}

export function dadosPayback(investimento: number | null | undefined, economiaMensal: number) {
  const r = retornoDoInvestimento(investimento, economiaMensal);
  if (r.estado !== "ok") return null;
  const ultimo = Math.ceil(r.meses * 1.25) + 1;
  const ponto = (mes: number) => ({ mes, saldo: economiaMensal * mes - r.investimento });
  // Série sob demanda para investimentos com horizontes muito longos.
  function* pontos() {
    for (let mes = 0; mes <= ultimo; mes++) yield ponto(mes);
  }
  return { pontos, inicio: ponto(0), fim: ponto(ultimo), retorno: { mes: r.meses, saldo: 0 }, rotulo: mesesRetorno(r.meses) };
}

export function dadosComposicaoCustos(atual: ResumoCenario, proposto?: ResumoCenario | null) {
  function barra(nome: string, r: ResumoCenario) {
    const total = r.totalMensal;
    const partes = [
      { nome: tr("grafico.pessoas"), valor: r.pessoasMensal },
      { nome: tr("composicao.equipamentos"), valor: r.equipamentosMensal },
      { nome: tr("card.sistemas"), valor: r.usoMensal + r.sistemasMensal },
    ];
    // Mesmo arredondamento do "Custo por modo" (1 casa), para o percentual dos equipamentos ser igual nas duas
    // páginas. A sobra que fecharia 99,9% ou 100,1% vai para a maior das outras parcelas.
    const decimos = partes.map(p => total ? Math.round(p.valor / total * 1000) : 0);
    if (total) {
      const maior = partes[2].valor > partes[0].valor ? 2 : 0;
      decimos[maior] += 1000 - decimos.reduce((soma, d) => soma + d, 0);
    }
    const fatias = partes.map((p, i) => ({ ...p, percentual: decimos[i] / 10 }));
    return { nome, total, fatias };
  }
  return proposto ? [barra(tr("comum.atual"), atual), barra(tr("comum.proposto"), proposto)] : [barra(tr("comum.atual"), atual)];
}

export function dadosCustoPorFase(atual: Cenario, proposto: Cenario | null | undefined, ctx: ContextoCusto) {
  const a = rollupFases(atual, ctx);
  const p = proposto && rollupFases(proposto, ctx);
  const fases = new Map([...atual.nodes, ...(proposto?.nodes ?? [])]
    .filter(n => tipoDoNo(n) === "raia" && (a.has(n.id) || p?.has(n.id)))
    .map(n => [n.id, n.data.label]));
  return Array.from(fases, ([id, nome]) => ({
    nome, atual: a.get(id)?.mensal ?? 0, proposto: p ? p.get(id)?.mensal ?? 0 : null,
  }));
}
