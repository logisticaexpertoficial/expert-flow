import { ehAtividade } from "./elementos.ts";
import { t as tr, type Chave } from "./i18n/index.ts";
import type { UsoCargo } from "./gente.ts";
import type { Cenario, Cliente, ModoCustoRecurso, Recurso, Sistema, TipoRecurso, TipoRecursoItem } from "./tipos.ts";

// Recursos (v0.5.5): equipamentos e ativos físicos da operação. Software continua em Sistemas.
//
// v0.5.6 — dimensionamento e custo operacional (regra exibida na tela e no relatório):
//   Custo estimado (R$/mês) = quantidade × horas previstas por unidade × custo/hora.
//   Custo/hora: informado direto (modo "hora") OU custo mensal por unidade ÷ horas de referência (modo "mensal").
//   Horas previstas (uso no cenário) ≠ horas de referência (base do R$/h): nunca se substituem.
//   Dado faltando ⇒ custo estimado R$ 0 com pendência visível (nunca NaN, nunca divisão por zero).
//   No fluxo: o custo estimado de cada recurso vinculado a ao menos uma atividade conta 1× (não é rateado),
//   inclusive com subprocessos — mesma regra da mensalidade de sistemas.

// v0.5.9 — tipos livres: o catálogo de tipos é do cliente (id estável + nome editável). Os sugeridos
// abaixo são só o ponto de partida; o usuário adiciona, renomeia e exclui à vontade. "Outro" é a única
// entrada fixa (sempre existe, fica por último e não pode ser excluída — o nome pode ser trocado).

/** Id fixo do tipo coringa "Outro" (com "Qual tipo?" em texto livre). */
export const TIPO_OUTRO = "outro";

/** Tipos sugeridos iniciais (defaults editáveis por cliente). */
export const TIPOS_RECURSO_PADRAO: readonly TipoRecursoItem[] = [
  { id: "empilhadeira", nome: "Empilhadeira / paleteira" },
  { id: "esteira", nome: "Esteira / transportador" },
  { id: "doca", nome: "Doca" },
  { id: "coletor", nome: "Coletor / leitor" },
  { id: "impressora", nome: "Impressora / etiquetadora" },
  { id: "armazenagem", nome: "Estrutura de armazenagem" },
  { id: TIPO_OUTRO, nome: "Outro" },
];

const CHAVE_TIPO: Record<string, Chave> = {
  empilhadeira: "tipoRecurso.empilhadeira",
  esteira: "tipoRecurso.esteira",
  doca: "tipoRecurso.doca",
  coletor: "tipoRecurso.coletor",
  impressora: "tipoRecurso.impressora",
  armazenagem: "tipoRecurso.armazenagem",
  [TIPO_OUTRO]: "tipoRecurso.outro",
};

/** Compat (≤ v0.5.8): ids e rótulos dos tipos sugeridos. */
export const TIPOS_RECURSO: TipoRecurso[] = TIPOS_RECURSO_PADRAO.map((t) => t.id);
export const ROTULO_TIPO_RECURSO: Record<string, string> = Object.fromEntries(TIPOS_RECURSO_PADRAO.map((t) => [t.id, t.nome]));

/** Limite do tipo personalizado (texto curto de rótulo). */
export const MAX_TIPO_PERSONALIZADO = 60;
/** Limite do nome de um tipo do catálogo. */
export const MAX_NOME_TIPO = 60;

/** Compara nomes sem diferenciar maiúsculas, acentos e espaços extras ("Doca" = " doca "). */
export function chaveNomeTipo(nome: string): string {
  return nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Catálogo efetivo do cliente: o gravado ou, sem personalização, os sugeridos. Sempre devolve uma cópia
 * com "Outro" presente e por último; ignora itens sem id ou repetidos.
 */
export function tiposDoCliente(c: Pick<Cliente, "tiposRecurso"> | null | undefined): TipoRecursoItem[] {
  const base = c?.tiposRecurso ?? TIPOS_RECURSO_PADRAO;
  const vistos = new Set<string>();
  const lista: TipoRecursoItem[] = [];
  let outro: TipoRecursoItem | null = null;
  for (const t of base) {
    if (!t || !t.id || vistos.has(t.id)) continue;
    vistos.add(t.id);
    const item = { id: t.id, nome: t.nome.trim() || ROTULO_TIPO_RECURSO[t.id] || tr("recurso.semNome") };
    if (t.id === TIPO_OUTRO) outro = item;
    else lista.push(item);
  }
  lista.push(outro ?? { id: TIPO_OUTRO, nome: "Outro" });
  return lista;
}

/** Nome do tipo pelo id; id desconhecido (ex.: tipo de outro cliente) cai no rótulo sugerido ou em "Outro". */
export function nomeTipo(tipos: TipoRecursoItem[], id: string): string {
  return nomeExibido(id, tipos.find((t) => t.id === id)?.nome ?? ROTULO_TIPO_RECURSO[id] ?? tipos.find((t) => t.id === TIPO_OUTRO)?.nome ?? "Outro");
}

/** Nome de tipo sugerido que ninguém renomeou é texto do app e segue o idioma; o gravado continua em pt-BR. */
function nomeExibido(id: string, nome: string): string {
  const chave = CHAVE_TIPO[id];
  if (chave && nome === ROTULO_TIPO_RECURSO[id]) return tr(chave);
  return nome === "Outro" ? tr("tipoRecurso.outro") : nome;
}

/**
 * Rótulo do tipo para exibição: com tipo "outro", o texto digitado pelo usuário (ex.: "Reach truck");
 * sem texto, o nome de "Outro". Demais tipos: nome atual no catálogo do cliente (renomear reflete aqui).
 */
export function rotuloTipoRecurso(r: Pick<Recurso, "tipo" | "tipoPersonalizado">, tipos: TipoRecursoItem[] = tiposDoCliente(null)): string {
  if (r.tipo === TIPO_OUTRO) {
    const t = (r.tipoPersonalizado ?? "").trim();
    if (t) return t;
  }
  return nomeTipo(tipos, r.tipo);
}

/** Erro de nome (vazio ou repetido) em PT-BR, ou null se o nome serve. `ignorarId` = o próprio tipo ao renomear. */
export function erroNomeTipo(tipos: TipoRecursoItem[], nome: string, ignorarId?: string): string | null {
  const limpo = nome.trim();
  if (!limpo) return tr("recurso.deNomeTipo");
  const chave = chaveNomeTipo(limpo);
  const igual = tipos.find((t) => t.id !== ignorarId && chaveNomeTipo(t.nome) === chave);
  return igual ? tr("recurso.jaExiste", { nome: igual.nome }) : null;
}

export type ResultadoTipos = { ok: true; tipos: TipoRecursoItem[] } | { ok: false; erro: string };

/** Acrescenta um tipo novo (antes de "Outro"). */
export function adicionarTipo(tipos: TipoRecursoItem[], id: string, nome: string): ResultadoTipos {
  const erro = erroNomeTipo(tipos, nome);
  if (erro) return { ok: false, erro };
  const novo = { id, nome: nome.trim().slice(0, MAX_NOME_TIPO) };
  const semOutro = tipos.filter((t) => t.id !== TIPO_OUTRO);
  return { ok: true, tipos: tiposDoCliente({ tiposRecurso: [...semOutro, novo, ...tipos.filter((t) => t.id === TIPO_OUTRO)] }) };
}

/** Renomeia pelo id (sugeridos inclusive). Recursos guardam o id, então todos passam a mostrar o nome novo. */
export function renomearTipo(tipos: TipoRecursoItem[], id: string, nome: string): ResultadoTipos {
  if (!tipos.some((t) => t.id === id)) return { ok: false, erro: tr("recurso.tipoNaoEncontrado") };
  const erro = erroNomeTipo(tipos, nome, id);
  if (erro) return { ok: false, erro };
  return { ok: true, tipos: tipos.map((t) => (t.id === id ? { ...t, nome: nome.trim().slice(0, MAX_NOME_TIPO) } : t)) };
}

/** Quantos recursos usam cada tipo (por id). */
export function usoDosTipos(recursos: Pick<Recurso, "tipo">[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of recursos) m.set(r.tipo, (m.get(r.tipo) ?? 0) + 1);
  return m;
}

/**
 * Exclui um tipo do catálogo sem perder informação: recursos que o usavam passam para "Outro" com o
 * nome antigo em "Qual tipo?" (o rótulo exibido não muda). "Outro" não pode ser excluído.
 */
export function excluirTipo<C extends Pick<Cliente, "recursos" | "tiposRecurso">>(cliente: C, id: string): C {
  if (id === TIPO_OUTRO) return cliente;
  const tipos = tiposDoCliente(cliente);
  const alvo = tipos.find((t) => t.id === id);
  if (!alvo) return cliente;
  return {
    ...cliente,
    tiposRecurso: tipos.filter((t) => t.id !== id),
    recursos: cliente.recursos.map((r) =>
      r.tipo === id ? { ...r, tipo: TIPO_OUTRO, tipoPersonalizado: alvo.nome.slice(0, MAX_TIPO_PERSONALIZADO) } : r,
    ),
  };
}

/**
 * Junta catálogos (ex.: ao usar um modelo salvo de outro cliente): os tipos do cliente valem; tipos
 * de `extra` com id novo entram — e só se forem usados pelos recursos que chegam (`usados`, opcional).
 */
export function mesclarTipos(base: TipoRecursoItem[], extra: TipoRecursoItem[] | undefined, usados?: Set<string>): TipoRecursoItem[] {
  if (!extra?.length) return base;
  const ids = new Set(base.map((t) => t.id));
  const novos = extra.filter((t) => t.id && !ids.has(t.id) && (!usados || usados.has(t.id)));
  if (!novos.length) return base;
  return tiposDoCliente({ tiposRecurso: [...base, ...novos] });
}

export const MODOS_CUSTO_RECURSO: ModoCustoRecurso[] = ["mensal", "hora"];

/** Horas de referência padrão: 1 turno (8 h × 22 dias úteis), mesma base de horas/mês do app. */
export const HORAS_REFERENCIA_PADRAO = 176;

export type UsoRecurso = UsoCargo;

const MESES_POR_ANO = 12;

function positivo(v: number | null | undefined): number {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0;
}

function informado(v: number | null | undefined): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0;
}

export function novoRecurso(id: string, n: number): Recurso {
  return {
    id,
    nome: `Equipamento ${n}`,
    tipo: "outro",
    quantidade: 1,
    horasPrevistas: null,
    modoCusto: "mensal",
    custoHora: null,
    custoMensal: null,
    horasReferencia: HORAS_REFERENCIA_PADRAO,
    notas: "",
  };
}

/** Cópia com todos os campos de custo e dimensionamento; só muda o id e o nome ("Cópia de …"). */
export function duplicarRecurso(r: Recurso, id: string): Recurso {
  return { ...structuredClone(r), id, nome: `Cópia de ${r.nome}` };
}

/** Insere a cópia logo depois do original (mantém a ordem do cadastro). */
export function inserirCopia(recursos: Recurso[], origemId: string, copia: Recurso): Recurso[] {
  const i = recursos.findIndex((r) => r.id === origemId);
  return i < 0 ? [...recursos, copia] : [...recursos.slice(0, i + 1), copia, ...recursos.slice(i + 1)];
}

export type OrigemCustoHoraRecurso = "direto" | "derivado";

export type CustoHoraRecurso = {
  /** R$/h por unidade; null quando não dá para calcular. */
  valor: number | null;
  origem: OrigemCustoHoraRecurso;
  /** Por que não há valor: custo não informado ou horas de referência ≤ 0. */
  problema: "sem-custo" | "referencia-invalida" | null;
};

/** Custo/hora por unidade: direto (modo "hora") ou custo mensal ÷ horas de referência (modo "mensal"). */
export function custoHoraRecurso(r: Pick<Recurso, "modoCusto" | "custoHora" | "custoMensal" | "horasReferencia">): CustoHoraRecurso {
  if (r.modoCusto === "hora") {
    return informado(r.custoHora)
      ? { valor: r.custoHora, origem: "direto", problema: null }
      : { valor: null, origem: "direto", problema: "sem-custo" };
  }
  if (!informado(r.custoMensal)) return { valor: null, origem: "derivado", problema: "sem-custo" };
  // Nunca divide por zero: referência vazia, zero ou negativa não gera R$/h.
  if (!(typeof r.horasReferencia === "number" && Number.isFinite(r.horasReferencia) && r.horasReferencia > 0)) {
    return { valor: null, origem: "derivado", problema: "referencia-invalida" };
  }
  return { valor: r.custoMensal / r.horasReferencia, origem: "derivado", problema: null };
}

export type PendenciaRecurso = "quantidade" | "horas" | "custo" | "referencia";

const TEXTO_PENDENCIA: Record<PendenciaRecurso, Chave> = {
  quantidade: "recurso.falta.quantidade",
  horas: "recurso.falta.horas",
  custo: "recurso.falta.custo",
  referencia: "recurso.falta.referencia",
};

export type CustoRecurso = {
  id: string;
  quantidade: number;
  /** Horas previstas por unidade no mês (0 se vazio). */
  horasPrevistas: number;
  /** Horas previstas × quantidade: o uso total do tipo de equipamento no mês. */
  horasTotais: number;
  custoHora: CustoHoraRecurso;
  /** Quantidade × horas previstas × R$/h. Sempre número finito ≥ 0. */
  mensal: number;
  anual: number;
  /** Horas previstas ÷ horas de referência (só no modo mensal com referência válida). */
  utilizacao: number | null;
  estado: "completo" | "incompleto" | "vazio";
  faltando: PendenciaRecurso[];
  /** Texto curto PT-BR, ex.: "Falta horas previstas". Vazio quando completo. */
  texto: string;
};

/** Custo operacional estimado do recurso no mês da análise. */
export function custoRecurso(r: Recurso): CustoRecurso {
  const quantidade = positivo(r.quantidade);
  const horasPrevistas = positivo(r.horasPrevistas);
  const ch = custoHoraRecurso(r);
  const mensal = ch.valor === null ? 0 : quantidade * horasPrevistas * ch.valor;
  const faltando: PendenciaRecurso[] = [];
  if (quantidade === 0) faltando.push("quantidade");
  if (horasPrevistas === 0) faltando.push("horas");
  if (ch.problema === "sem-custo") faltando.push("custo");
  if (ch.problema === "referencia-invalida") faltando.push("referencia");
  const vazio = horasPrevistas === 0 && ch.problema === "sem-custo";
  const estado = faltando.length === 0 ? "completo" : vazio ? "vazio" : "incompleto";
  const ref = r.modoCusto === "mensal" && typeof r.horasReferencia === "number" && r.horasReferencia > 0 ? r.horasReferencia : null;
  const lista = faltando.map((p) => tr(TEXTO_PENDENCIA[p]));
  const juntar = lista.length <= 1 ? (lista[0] ?? "") : `${lista.slice(0, -1).join(", ")} ${tr("comum.e")} ${lista[lista.length - 1]}`;
  return {
    id: r.id,
    quantidade,
    horasPrevistas,
    horasTotais: quantidade * horasPrevistas,
    custoHora: ch,
    mensal: Number.isFinite(mensal) ? mensal : 0,
    anual: (Number.isFinite(mensal) ? mensal : 0) * MESES_POR_ANO,
    utilizacao: ref !== null && horasPrevistas > 0 ? horasPrevistas / ref : null,
    estado,
    faltando,
    texto: estado === "completo" ? "" : estado === "vazio" ? tr("recurso.semHorasCusto") : tr("custo.faltaLista", { lista: juntar }),
  };
}

/** Totais do cadastro inteiro (a operação), vinculados ou não a atividades. */
export function resumoRecursos(recursos: Recurso[]): {
  unidades: number;
  horasTotais: number;
  custoMensal: number;
  custoAnual: number;
  /** Recursos com dado faltando (o total está subestimado). */
  incompletos: number;
} {
  let unidades = 0;
  let horasTotais = 0;
  let custoMensal = 0;
  let incompletos = 0;
  for (const r of recursos) {
    const c = custoRecurso(r);
    unidades += c.quantidade;
    horasTotais += c.horasTotais;
    custoMensal += c.mensal;
    if (c.estado !== "completo") incompletos += 1;
  }
  return { unidades, horasTotais, custoMensal, custoAnual: custoMensal * MESES_POR_ANO, incompletos };
}

/** Recursos vinculados a ao menos uma atividade do cenário (sem subprocessos), na ordem do cadastro. */
export function recursosDoCenario(cenario: Cenario, recursos: Recurso[]): Recurso[] {
  const usados = new Set(cenario.nodes.filter(ehAtividade).flatMap((n) => n.data.recursoIds ?? []));
  return recursos.filter((r) => usados.has(r.id));
}

/** Atividades (Atual e Proposto, todos os fluxos) que usam cada recurso. Mesma regra de Gente/Sistemas. */
export function usoDosRecursos(cliente: Pick<Cliente, "recursos" | "fluxos">): Map<string, UsoRecurso> {
  const usos = new Map<string, UsoRecurso>(cliente.recursos.map((r) => [r.id, { atual: 0, proposto: 0, total: 0, fluxos: 0 }]));
  for (const fluxo of cliente.fluxos) {
    const vistos = new Set<string>();
    for (const campo of ["atual", "proposto"] as const) {
      for (const no of fluxo[campo]?.nodes ?? []) {
        if (!ehAtividade(no)) continue;
        for (const id of new Set(no.data.recursoIds ?? [])) {
          const uso = usos.get(id);
          if (!uso) continue;
          uso[campo] += 1;
          uso.total += 1;
          vistos.add(id);
        }
      }
    }
    for (const id of vistos) usos.get(id)!.fluxos += 1;
  }
  return usos;
}

/** Recursos citados por um conjunto de fluxos, na ordem do cadastro. */
export function recursosDosFluxos(cliente: Pick<Cliente, "recursos">, fluxos: Cliente["fluxos"]): Recurso[] {
  const ids = new Set(fluxos.flatMap((f) => [...f.atual.nodes, ...(f.proposto?.nodes ?? [])]).flatMap((n) => n.data.recursoIds ?? []));
  return cliente.recursos.filter((r) => ids.has(r.id));
}

function normalizar(t: string): string {
  return t
    .replace(/^\s*(\[[^\]]*\]\s*)+/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Anti-duplicação com Sistemas: devolve o sistema que parece cobrir o mesmo item (ex.: "Coletor RF"
 * cadastrado nos dois lados). Regra: Sistemas = software/licença/locação do pacote; Recursos = equipamento
 * físico. Se o mesmo item tem custo nos dois, ele seria somado duas vezes no fluxo — a tela avisa.
 */
export function possivelDuplicidadeSistema(r: Pick<Recurso, "nome" | "tipo">, sistemas: Sistema[]): Sistema | null {
  const nome = normalizar(r.nome);
  if (nome.length < 4) return null;
  const palavras = (t: string) => new Set(t.split(" ").filter((p) => p.length >= 4));
  const minhas = palavras(nome);
  for (const s of sistemas) {
    const outro = normalizar(s.nome);
    if (outro.length < 4) continue;
    if (outro === nome || outro.includes(nome) || nome.includes(outro)) return s;
    if (r.tipo === "coletor" && /coletor|leitor|rf\b|scanner/.test(outro)) return s;
    const comuns = [...palavras(outro)].filter((p) => minhas.has(p));
    if (comuns.length >= 2) return s;
  }
  return null;
}
