import { ehAtividade, rotuloConector, tipoDoNo } from "./elementos.ts";
import { t } from "./i18n/index.ts";
import type { Cargo, Cenario } from "./tipos.ts";

export const COR_HANDOFF = "#786657";
export const ICONE_HANDOFF = "⇄";
export type PassagemCargo = { origem: string; destino: string; arestaIds: string[]; handoff: boolean; semCargo: boolean; rotulo: string | null };

export function rotuloPassagem(rotulo: string | null | undefined, passagem?: string) {
  const { texto, tom } = rotuloConector(rotulo);
  const soIcone = !!passagem && !texto;
  return { texto: soIcone ? ICONE_HANDOFF : texto, tom, soIcone, passagem };
}

export function passagensPorAresta(cenario: Cenario, cargos: readonly Cargo[], passagens = passagensEntreCargos(cenario, cargos)) {
  const mapa = new Map<string, string>();
  for (const { rotulo, arestaIds } of passagens) {
    if (!rotulo) continue;
    for (const id of arestaIds) {
      const anterior = mapa.get(id);
      mapa.set(id, anterior ? `${anterior}\n${rotulo}` : rotulo);
    }
  }
  return mapa;
}
/** Uma passagem por par de atividades; caminhos alternativos não duplicam a contagem.
 * Para no próximo nó de atividade. Visitados por origem evitam ciclos entre eventos/decisões. */
export function passagensEntreCargos(cenario: Cenario, cargos: readonly Cargo[]): PassagemCargo[] {
  const nos = new Map(cenario.nodes.map((n) => [n.id, n]));
  const saidas = new Map<string, typeof cenario.edges>();
  for (const e of cenario.edges) {
    const lista = saidas.get(e.source) ?? [];
    lista.push(e);
    saidas.set(e.source, lista);
  }
  const resultado: PassagemCargo[] = [];
  for (const origem of cenario.nodes.filter(ehAtividade)) {
    // Descobre cada nó uma única vez por origem. A ordem das saídas é a
    // das arestas do desenho, inclusive quando dois ramos voltam a se unir.
    type Ramo = { aresta: string; destino: string; atividade: boolean };
    const visitados = new Set<string>();
    const ramos = new Map<string, Ramo[]>();
    const descobrir = (id: string) => {
      if (visitados.has(id)) return;
      visitados.add(id);
      const lista: Ramo[] = [];
      ramos.set(id, lista);
      for (const e of saidas.get(id) ?? []) {
        const n = nos.get(e.target);
        if (!n || tipoDoNo(n) === "raia") continue;
        const atividade = ehAtividade(n);
        lista.push({ aresta: e.id, destino: n.id, atividade });
        if (!atividade) descobrir(n.id);
      }
    };
    descobrir(origem.id);

    const destinos = new Map<string, Set<string>>();
    const caminho: string[] = [];
    const pilha = new Set<string>();
    type Resumo = { destinos: Set<string>; bloqueios: Set<string>; internos: Set<string> };
    const resumos = new Map<string, Resumo[]>();
    const registrar = (destino: string) => {
      const ids = destinos.get(destino) ?? new Set<string>();
      for (const id of caminho) ids.add(id);
      destinos.set(destino, ids);
    };
    // Na junção, só falta registrar o prefixo alternativo. Em ciclos, uma
    // saída bloqueada por um ancestral pode ser válida por outra entrada.
    const agregar = (id: string): Resumo => {
      const anteriores = resumos.get(id) ?? [];
      const pronto = anteriores.find((r) => {
        for (const b of r.bloqueios) if (!pilha.has(b)) return false;
        for (const n of r.internos) if (pilha.has(n)) return false;
        return true;
      });
      if (pronto) {
        for (const destino of pronto.destinos) registrar(destino);
        return pronto;
      }
      pilha.add(id);
      const resumo: Resumo = { destinos: new Set(), bloqueios: new Set(), internos: new Set() };
      for (const ramo of ramos.get(id)!) {
        caminho.push(ramo.aresta);
        if (ramo.atividade) {
          registrar(ramo.destino);
          resumo.destinos.add(ramo.destino);
        } else if (pilha.has(ramo.destino)) {
          resumo.bloqueios.add(ramo.destino);
        } else {
          const filho = agregar(ramo.destino);
          for (const destino of filho.destinos) resumo.destinos.add(destino);
          // Só os caminhos de volta podem cruzar outra entrada do ciclo.
          if (filho.bloqueios.size) {
            resumo.internos.add(ramo.destino);
            for (const n of filho.internos) resumo.internos.add(n);
          }
          for (const bloqueio of filho.bloqueios) resumo.bloqueios.add(bloqueio);
        }
        caminho.pop();
      }
      pilha.delete(id);
      resumo.bloqueios.delete(id);
      anteriores.push(resumo);
      resumos.set(id, anteriores);
      return resumo;
    };
    agregar(origem.id);
    for (const [destino, ids] of destinos) {
      const a = cargos.find((c) => c.id === origem.data.cargoId);
      const b = cargos.find((c) => c.id === nos.get(destino)!.data.cargoId);
      const handoff = !!a && !!b && a.id !== b.id;
      resultado.push({ origem: origem.id, destino, arestaIds: [...ids], handoff, semCargo: !a || !b, rotulo: handoff ? t("handoff.passagem", { origem: a.nome, destino: b.nome }) : null });
    }
  }
  return resultado;
}
