import { tamanhoNo, tipoDoNo } from "./elementos.ts";
import { custoEtapa, situacaoCusto, resumoCenario, type ContextoCusto } from "./custos.ts";
import type { Cenario, EtapaNode, ModoExecucao } from "./tipos.ts";

export type ResumoRaia = {
  /** Atividades atribuídas à fase; geometria apenas quando não há raiaId. */
  atividades: number;
  subprocessos: number;
  /** Raias aninhadas geometricamente dentro desta. */
  raiasInternas: number;
  /** Cargos distintos: responsáveis + envolvidos. */
  gente: number;
  recursos: number;
  sistemas: number;
  cicloMinutos: number;
  horasMes: number;
  totalMensal: number;
  parcelas: { gente: number; recursos: number; sistemas: number };
  incompletas: number;
  /** Quantas atividades em cada modo de execução (barra "Execução" do painel). */
  modos: Record<ModoExecucao, number>;
};

/** O nó está dentro da raia? Mesmo critério de atribuirRaias: o centro do nó dentro da faixa. */
function dentro(raia: EtapaNode, n: EtapaNode): boolean {
  const z = tamanhoNo(raia);
  const t = tamanhoNo(n);
  const x = n.position.x + t.largura / 2;
  const y = n.position.y + t.altura / 2;
  return x >= raia.position.x && x <= raia.position.x + z.largura && y >= raia.position.y && y <= raia.position.y + z.altura;
}

/** Nós dentro da raia (geometria, para pegar também as raias internas e o que está nelas). */
export function nosDaRaia(cenario: Cenario, raiaId: string): EtapaNode[] {
  const raia = cenario.nodes.find((n) => n.id === raiaId);
  if (!raia || tipoDoNo(raia) !== "raia") return [];
  return cenario.nodes.filter((n) => n.id !== raia.id && dentro(raia, n));
}

export function resumirRaia(
  cenario: Cenario,
  raiaId: string,
  ctx: ContextoCusto,
  nome?: "atual" | "proposto",
): ResumoRaia {
  const nos = nosDaRaia(cenario, raiaId);
  // Atribuição explícita prevalece; raias internas não transferem suas atividades para a fase externa.
  const membros = cenario.nodes.filter((n) => n.raiaId != null ? n.raiaId === raiaId : nos.includes(n));
  const recorte: Cenario = { nodes: membros.filter((n) => tipoDoNo(n) !== "raia"), edges: [] };
  const r = resumoCenario(recorte, ctx, undefined, nome);
  const ativ = recorte.nodes.filter((n) => tipoDoNo(n) === "etapa");
  const custos = ativ.map((n) => custoEtapa(n, ctx));
  const cargos = new Set<string>();
  const recursos = new Set<string>();
  const sistemas = new Set<string>();
  const modos: Record<ModoExecucao, number> = { manual: 0, hibrida: 0, sistema: 0, automatica: 0 };
  for (const n of ativ) {
    modos[n.data.modo ?? "manual"] = (modos[n.data.modo ?? "manual"] ?? 0) + 1;
    if (n.data.cargoId) cargos.add(n.data.cargoId);
    for (const id of n.data.envolvidosIds ?? []) cargos.add(id);
    for (const id of n.data.recursoIds ?? []) recursos.add(id);
    for (const id of n.data.sistemaIds ?? []) sistemas.add(id);
  }
  // Só conta ids que existem no cadastro (vínculos órfãos não viram "gente fantasma").
  const existe = <T extends { id: string }>(lista: T[] | undefined, ids: Set<string>) =>
    (lista ?? []).filter((x) => ids.has(x.id)).length;
  return {
    atividades: ativ.length,
    subprocessos: recorte.nodes.filter((n) => tipoDoNo(n) === "subprocesso").length,
    raiasInternas: nos.filter((n) => tipoDoNo(n) === "raia").length,
    gente: existe(ctx.cargos, cargos),
    recursos: existe(ctx.recursos, recursos),
    sistemas: existe(ctx.sistemas, sistemas),
    cicloMinutos: custos.reduce((s, e) => s + e.tempoMinutos, 0),
    horasMes: custos.reduce((s, c) => s + c.tempoMinutos / 60 * c.frequenciaMensal, 0),
    // Custo direto: mesmas atividades e mesma soma do cabeçalho; recursos são informativos.
    totalMensal: custos.reduce((s, c) => s + c.mensal, 0),
    parcelas: { gente: custos.reduce((s, c) => s + c.pessoasMensal, 0), recursos: r.equipamentosMensal, sistemas: custos.reduce((s, c) => s + c.usoMensal, 0) },
    incompletas: custos.filter((c) => situacaoCusto(c).estado !== "completo").length,
    modos,
  };
}
