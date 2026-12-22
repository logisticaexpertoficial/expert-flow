import { custoEtapa, type ContextoCusto, type CustoEtapa } from "./custos.ts";
import { tipoDoNo } from "./elementos.ts";
import type { Cenario, EtapaData } from "./tipos.ts";

/** Cache de apresentação por cadastro: posição, seleção e medição não mudam o custo. */
export function criarCacheCustosCanvas(cadastro: ContextoCusto) {
  const atividades = new WeakMap<EtapaData, Map<string, CustoEtapa>>();
  const cenarios = new WeakMap<Cenario, Map<string, CustoEtapa>>();
  return (cenario: Cenario) => {
    const existente = cenarios.get(cenario);
    if (existente) return existente;
    const mapa = new Map<string, CustoEtapa>();
    for (const no of cenario.nodes) {
      if (tipoDoNo(no) !== "etapa") continue;
      let porId = atividades.get(no.data);
      if (!porId) atividades.set(no.data, porId = new Map());
      let custo = porId.get(no.id);
      if (!custo) porId.set(no.id, custo = custoEtapa(no, cadastro));
      mapa.set(no.id, custo);
    }
    cenarios.set(cenario, mapa);
    return mapa;
  };
}
