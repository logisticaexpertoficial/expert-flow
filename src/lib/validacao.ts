import { ehEstadoProposto } from "./estadoProposto.ts";
import { logoValido } from "./logo.ts";
import { HORAS_REFERENCIA_PADRAO, MAX_NOME_TIPO, MAX_TIPO_PERSONALIZADO, MODOS_CUSTO_RECURSO, TIPO_OUTRO } from "./recursos.ts";
import { ehTipoAtividade } from "./tipoAtividade.ts";
import type {
  Aresta,
  Cargo,
  Cenario,
  Cliente,
  EtapaNode,
  Fluxo,
  ModoExecucao,
  Recurso,
  Sistema,
  TipoRecursoItem,
  TipoAresta,
  TipoNo,
  TipoRaia,
} from "./tipos.ts";

// Validação manual (sem bibliotecas): confere a estrutura e devolve uma cópia normalizada.
// Erros são mensagens em PT-BR com o caminho do campo, para mostrar ao usuário.
// Valida o formato da v0.3; dados mais antigos passam antes por migracao.ts.

type Obj = Record<string, unknown>;

export type Resultado<T> = { ok: true; valor: T } | { ok: false; erros: string[] };

export const TIPOS_NO: TipoNo[] = ["etapa", "inicio", "fim", "decisao", "subprocesso", "raia"];
export const MODOS: ModoExecucao[] = ["manual", "sistema", "hibrida", "automatica"];
const TIPOS_RAIA: TipoRaia[] = ["area", "cargo", "sistema"];
const TIPOS_ARESTA: TipoAresta[] = ["normal", "retorno"];

function ehObjeto(v: unknown): v is Obj {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function texto(o: Obj, campo: string, caminho: string, erros: string[], padrao?: string): string {
  const v = o[campo];
  if (typeof v === "string") return v;
  if (padrao !== undefined && v === undefined) return padrao;
  erros.push(`${caminho}.${campo}: texto obrigatório`);
  return "";
}

function textoOuNulo(o: Obj, campo: string, caminho: string, erros: string[]): string | null {
  const v = o[campo];
  if (v === undefined || v === null) return null;
  if (typeof v === "string") return v;
  erros.push(`${caminho}.${campo}: deve ser texto ou nulo`);
  return null;
}

function numero(o: Obj, campo: string, caminho: string, erros: string[], padrao?: number): number {
  const v = o[campo];
  if (typeof v === "number" && Number.isFinite(v)) {
    if (v < 0) erros.push(`${caminho}.${campo}: não pode ser negativo`);
    return v;
  }
  if (padrao !== undefined && (v === undefined || v === null)) return padrao;
  erros.push(`${caminho}.${campo}: número obrigatório`);
  return 0;
}

/** Campo opcional que, se presente, tem de ser um dos valores aceitos. */
function opcao<T extends string>(o: Obj, campo: string, aceitos: T[], caminho: string, erros: string[], padrao: T): T {
  const v = o[campo];
  if (v === undefined || v === null) return padrao;
  if (typeof v === "string" && (aceitos as string[]).includes(v)) return v as T;
  erros.push(`${caminho}.${campo}: valor inválido "${String(v)}" (aceitos: ${aceitos.join(", ")})`);
  return padrao;
}

function lista(o: Obj, campo: string, caminho: string, erros: string[], opcional = false): unknown[] {
  const v = o[campo];
  if (Array.isArray(v)) return v;
  if (opcional && v === undefined) return [];
  erros.push(`${caminho}.${campo}: lista obrigatória`);
  return [];
}

function validarCargo(v: unknown, caminho: string, erros: string[]): Cargo {
  if (!ehObjeto(v)) {
    erros.push(`${caminho}: cargo inválido`);
    return { id: "", nome: "", custoHora: 0 };
  }
  const cargo: Cargo = {
    id: texto(v, "id", caminho, erros),
    nome: texto(v, "nome", caminho, erros),
    ...(v.exemplo === true ? { exemplo: true as const } : {}),
    custoHora: numero(v, "custoHora", caminho, erros),
  };
  if (v.pessoas !== undefined && v.pessoas !== null) cargo.pessoas = numero(v, "pessoas", caminho, erros);
  if (v.pendente === true) cargo.pendente = true;
  return cargo;
}

function numeroOuNulo(o: Obj, campo: string, caminho: string, erros: string[]): number | null {
  const v = o[campo];
  return v === null || v === undefined ? null : numero(o, campo, caminho, erros);
}

/**
 * v0.5.6 — migração aditiva (sem trocar VERSAO_DADOS nem a chave do IndexedDB): recurso salvo na v0.5.5
 * não tem `modoCusto`. Se tinha custo mensal, vira modo "mensal" com referência = previstas = 176 h,
 * o que preserva exatamente o valor que a v0.5.5 mostrava (quantidade × R$/mês). Sem custo, fica sem horas.
 */
function validarRecurso(v: unknown, caminho: string, erros: string[]): Recurso {
  if (!ehObjeto(v)) {
    erros.push(`${caminho}: equipamento inválido`);
    return {
      id: "",
      nome: "",
      tipo: "outro",
      quantidade: 0,
      horasPrevistas: null,
      modoCusto: "mensal",
      custoHora: null,
      custoMensal: null,
      horasReferencia: HORAS_REFERENCIA_PADRAO,
      notas: "",
    };
  }
  const custoMensal = numeroOuNulo(v, "custoMensal", caminho, erros);
  const legado = v.modoCusto === undefined;
  // v0.5.8: tipo personalizado (opcional). Só grava o campo quando há texto, para não poluir dados antigos.
  const tipoPersonalizado = (textoOuNulo(v, "tipoPersonalizado", caminho, erros) ?? "").slice(0, MAX_TIPO_PERSONALIZADO);
  return {
    id: texto(v, "id", caminho, erros),
    nome: texto(v, "nome", caminho, erros),
    ...(v.exemplo === true ? { exemplo: true as const } : {}),
    tipo: tipoRecurso(v, caminho, erros),
    ...(tipoPersonalizado ? { tipoPersonalizado } : {}),
    quantidade: numero(v, "quantidade", caminho, erros, 1),
    horasPrevistas: legado && custoMensal !== null ? HORAS_REFERENCIA_PADRAO : numeroOuNulo(v, "horasPrevistas", caminho, erros),
    modoCusto: opcao(v, "modoCusto", MODOS_CUSTO_RECURSO, caminho, erros, "mensal"),
    custoHora: numeroOuNulo(v, "custoHora", caminho, erros),
    custoMensal,
    horasReferencia: legado ? HORAS_REFERENCIA_PADRAO : numeroOuNulo(v, "horasReferencia", caminho, erros),
    notas: texto(v, "notas", caminho, erros, ""),
  };
}

/** v0.5.9: tipo é o id de um item do catálogo do cliente — qualquer texto curto vale (sem enum fechado). */
function tipoRecurso(o: Obj, caminho: string, erros: string[]): string {
  const v = o.tipo;
  if (v === undefined || v === null) return TIPO_OUTRO;
  if (typeof v !== "string") {
    erros.push(`${caminho}.tipo: deve ser texto`);
    return TIPO_OUTRO;
  }
  const id = v.trim().slice(0, 80);
  return id || TIPO_OUTRO;
}

/** v0.5.9: catálogo de tipos do cliente. Ausente ⇒ undefined (valem os sugeridos). Itens ruins são descartados. */
function validarTiposRecurso(o: Obj, caminho: string, erros: string[]): TipoRecursoItem[] | undefined {
  const v = o.tiposRecurso;
  if (v === undefined || v === null) return undefined;
  if (!Array.isArray(v)) {
    erros.push(`${caminho}.tiposRecurso: deve ser lista`);
    return undefined;
  }
  const vistos = new Set<string>();
  const tipos: TipoRecursoItem[] = [];
  for (const t of v) {
    if (!ehObjeto(t) || typeof t.id !== "string" || typeof t.nome !== "string") continue;
    const id = t.id.trim().slice(0, 80);
    const nome = t.nome.trim().slice(0, MAX_NOME_TIPO);
    if (!id || !nome || vistos.has(id)) continue;
    vistos.add(id);
    tipos.push({ id, nome });
  }
  return tipos;
}

function validarSistema(v: unknown, caminho: string, erros: string[]): Sistema {
  if (!ehObjeto(v)) {
    erros.push(`${caminho}: sistema inválido`);
    return { id: "", nome: "", logo: null, custoMensal: 0, custoPorUso: null };
  }
  const logo = v.logo;
  if (logo !== undefined && logo !== null && !logoValido(logo)) {
    erros.push(`${caminho}.logo: imagem inválida ou grande demais`);
  }
  return {
    id: texto(v, "id", caminho, erros),
    nome: texto(v, "nome", caminho, erros),
    ...(v.exemplo === true ? { exemplo: true as const } : {}),
    logo: logoValido(logo) ? logo : null,
    custoMensal: numero(v, "custoMensal", caminho, erros),
    custoPorUso: v.custoPorUso === null || v.custoPorUso === undefined ? null : numero(v, "custoPorUso", caminho, erros),
  };
}

function validarEtapa(v: unknown, caminho: string, erros: string[]): EtapaNode | null {
  if (!ehObjeto(v)) {
    erros.push(`${caminho}: etapa inválida`);
    return null;
  }
  const pos = ehObjeto(v.position) ? v.position : null;
  if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) {
    erros.push(`${caminho}.position: x e y devem ser números finitos`);
  }
  const d = ehObjeto(v.data) ? v.data : null;
  if (!d) {
    erros.push(`${caminho}.data: dados da etapa obrigatórios`);
    return null;
  }
  const c = `${caminho}.data`;
  // Nós sem tipo (gravados pelo React Flow sem "type") são atividades.
  const tipo = opcao(v, "type", TIPOS_NO, caminho, erros, "etapa");
  // Tempo e frequência só são obrigatórios na atividade; nos demais elementos valem 0.
  const padraoNumero = tipo === "etapa" ? undefined : 0;
  const sistemaIds = lista(d, "sistemaIds", c, erros, true);
  if (sistemaIds.some((f) => typeof f !== "string")) erros.push(`${c}.sistemaIds: só textos`);
  const recursoIds = d.recursoIds === undefined ? undefined : lista(d, "recursoIds", c, erros, true);
  if (recursoIds?.some((f) => typeof f !== "string")) erros.push(`${c}.recursoIds: só textos`);
  const envolvidosIds = d.envolvidosIds === undefined ? undefined : lista(d, "envolvidosIds", c, erros, true);
  if (envolvidosIds?.some((f) => typeof f !== "string")) erros.push(`${c}.envolvidosIds: só textos`);
  const manual = d.custoHoraManual;
  const data: EtapaNode["data"] = {
    ...(d.exemplo === true ? { exemplo: true } : {}),
    cargoId: textoOuNulo(d, "cargoId", c, erros),
    custoHoraManual: manual === null || manual === undefined ? null : numero(d, "custoHoraManual", c, erros),
    sistemaIds: sistemaIds.filter((f): f is string => typeof f === "string"),
    modo: opcao(d, "modo", MODOS, c, erros, "manual"),
    tempoMinutos: numero(d, "tempoMinutos", c, erros, padraoNumero),
    frequenciaMensal: numero(d, "frequenciaMensal", c, erros, padraoNumero),
    label: texto(d, "label", c, erros, ""),
    ...(typeof d.observacao === "string" ? { observacao: d.observacao } : {}),
  };
  if (d.aposProposto === true) data.aposProposto = true;
  if (ehTipoAtividade(d.tipoAtividade)) data.tipoAtividade = d.tipoAtividade;
  const sugestao = d.sugestaoAplicada;
  if (ehObjeto(sugestao) && typeof sugestao.id === "string" && typeof sugestao.titulo === "string" && ehObjeto(sugestao.antes)) {
    const { tempoMinutos, modo } = sugestao.antes;
    const valido = MODOS.find((m) => m === modo);
    if (valido && typeof tempoMinutos === "number" && Number.isFinite(tempoMinutos) && tempoMinutos >= 0) {
      const marca = { id: sugestao.id, titulo: sugestao.titulo, antes: { tempoMinutos, modo: valido } };
      const depois = sugestao.depois;
      data.sugestaoAplicada = marca;
      if (ehObjeto(depois)) {
        const tempo = depois.tempoMinutos;
        const modoDepois = MODOS.find((m) => m === depois.modo);
        if ((tempo === undefined || (typeof tempo === "number" && Number.isFinite(tempo) && tempo >= 0))
          && (depois.modo === undefined || modoDepois) && (tempo !== undefined || modoDepois)) {
          data.sugestaoAplicada = { ...marca, depois: { tempoMinutos: tempo, modo: modoDepois } };
        }
      }
    }
  }
  if (envolvidosIds) data.envolvidosIds = envolvidosIds.filter((f): f is string => typeof f === "string");
  if (recursoIds) data.recursoIds = recursoIds.filter((f): f is string => typeof f === "string");
  if (tipo === "subprocesso") data.fluxoRefId = textoOuNulo(d, "fluxoRefId", c, erros);
  if (tipo === "raia") {
    data.raiaTipo = opcao(d, "raiaTipo", TIPOS_RAIA, c, erros, "area");
    data.raiaRefId = textoOuNulo(d, "raiaRefId", c, erros);
  }
  const geometria: Obj = {};
  for (const campo of ["width", "height", "zIndex"]) {
    if (Number.isFinite(v[campo])) geometria[campo] = v[campo];
  }
  if (tipo === "raia") {
    if (ehObjeto(v.style)) {
      const { width, height } = v.style;
      geometria.style = { ...(Number.isFinite(width) && { width }), ...(Number.isFinite(height) && { height }) };
    }
  } else {
    if (typeof v.parentNode === "string") geometria.parentNode = v.parentNode;
    for (const campo of ["raiaId", "raiaCargoId", "raiaSistemaId"]) {
      if (typeof v[campo] === "string" || v[campo] === null) geometria[campo] = v[campo];
    }
  }
  return {
    ...geometria,
    id: texto(v, "id", caminho, erros),
    type: tipo,
    position: { x: typeof pos?.x === "number" ? pos.x : 0, y: typeof pos?.y === "number" ? pos.y : 0 },
    data,
  };
}

function validarAresta(v: unknown, caminho: string, erros: string[]): Aresta | null {
  if (!ehObjeto(v)) {
    erros.push(`${caminho}: ligação inválida`);
    return null;
  }
  const aresta: Aresta = {
    ...(typeof v.animated === "boolean" ? { animated: v.animated } : {}),
    ...(typeof v.sourceHandle === "string" || v.sourceHandle === null ? { sourceHandle: v.sourceHandle } : {}),
    ...(typeof v.targetHandle === "string" || v.targetHandle === null ? { targetHandle: v.targetHandle } : {}),
    id: texto(v, "id", caminho, erros),
    source: texto(v, "source", caminho, erros),
    target: texto(v, "target", caminho, erros),
  };
  if (v.data !== undefined && v.data !== null) {
    if (!ehObjeto(v.data)) {
      erros.push(`${caminho}.data: deve ser um objeto`);
    } else {
      const c = `${caminho}.data`;
      aresta.data = {
        rotulo: texto(v.data, "rotulo", c, erros, ""),
        tipo: opcao(v.data, "tipo", TIPOS_ARESTA, c, erros, "normal"),
      };
    }
  }
  return aresta;
}

function validarCenario(v: unknown, caminho: string, erros: string[]): Cenario {
  if (!ehObjeto(v)) {
    erros.push(`${caminho}: cenário inválido`);
    return { nodes: [], edges: [] };
  }
  const nodes = lista(v, "nodes", caminho, erros)
    .map((n, i) => validarEtapa(n, `${caminho}.nodes[${i}]`, erros))
    .filter((n): n is EtapaNode => n !== null);
  // Fases são raízes. Só filhos diretos podem apontar para elas, sem aninhamento ou ciclos.
  const fases = new Set(nodes.filter((n) => n.type === "raia").map((n) => n.id));
  const ids = new Set<string>();
  for (const no of nodes) {
    if (ids.has(no.id)) erros.push(`${caminho}.nodes: identificador duplicado`);
    ids.add(no.id);
    if (typeof no.parentNode !== "string" || !fases.has(no.parentNode)) delete no.parentNode;
    if (typeof no.raiaId === "string" && !fases.has(no.raiaId)) delete no.raiaId;
  }
  const edges = lista(v, "edges", caminho, erros, true)
    .map((e, i) => validarAresta(e, `${caminho}.edges[${i}]`, erros))
    .filter((e): e is Aresta => e !== null);
  return { nodes, edges };
}

function validarFluxo(v: unknown, caminho: string, erros: string[]): Fluxo | null {
  if (!ehObjeto(v)) {
    erros.push(`${caminho}: fluxo inválido`);
    return null;
  }
  const agora = new Date().toISOString();
  return {
    id: texto(v, "id", caminho, erros),
    nome: texto(v, "nome", caminho, erros),
    ...(v.exemplo === true ? { exemplo: true as const } : {}),
    atual: validarCenario(v.atual, `${caminho}.atual`, erros),
    proposto: v.proposto === null || v.proposto === undefined ? null : validarCenario(v.proposto, `${caminho}.proposto`, erros),
    ...(v.proposto != null && ehEstadoProposto(v.estadoProposto) ? { estadoProposto: v.estadoProposto } : {}),
    ...(v.proposto != null && typeof v.investimentoUnico === "number" && Number.isFinite(v.investimentoUnico) && v.investimentoUnico > 0 && v.investimentoUnico <= 1e12 ? { investimentoUnico: v.investimentoUnico } : {}),
    premissas: texto(v, "premissas", caminho, erros, ""),
    criadoEm: texto(v, "criadoEm", caminho, erros, agora),
    atualizadoEm: texto(v, "atualizadoEm", caminho, erros, agora),
  };
}

function idsUnicos(itens: { id: string }[], caminho: string, erros: string[]) {
  const vistos = new Set<string>();
  for (const { id } of itens) {
    if (vistos.has(id)) erros.push(`${caminho}: id repetido "${id}"`);
    vistos.add(id);
  }
}

export function validarCliente(v: unknown, caminho = "cliente"): Resultado<Cliente> {
  const erros: string[] = [];
  if (!ehObjeto(v)) return { ok: false, erros: [`${caminho}: cliente inválido`] };
  const agora = new Date().toISOString();
  const cliente: Cliente = {
    id: texto(v, "id", caminho, erros),
    nome: texto(v, "nome", caminho, erros),
    ...(v.exemplo === true ? { exemplo: true as const } : {}),
    ...(typeof v.origemModelo === "string" ? { origemModelo: v.origemModelo } : {}),
    cargos: lista(v, "cargos", caminho, erros, true).map((c, i) => validarCargo(c, `${caminho}.cargos[${i}]`, erros)),
    sistemas: lista(v, "sistemas", caminho, erros, true).map((s, i) => validarSistema(s, `${caminho}.sistemas[${i}]`, erros)),
    recursos: lista(v, "recursos", caminho, erros, true).map((r, i) => validarRecurso(r, `${caminho}.recursos[${i}]`, erros)),
    ...(() => {
      const tiposRecurso = validarTiposRecurso(v, caminho, erros);
      return tiposRecurso ? { tiposRecurso } : {};
    })(),
    fluxos: lista(v, "fluxos", caminho, erros)
      .map((f, i) => validarFluxo(f, `${caminho}.fluxos[${i}]`, erros))
      .filter((f): f is Fluxo => f !== null),
    criadoEm: texto(v, "criadoEm", caminho, erros, agora),
    atualizadoEm: texto(v, "atualizadoEm", caminho, erros, agora),
  };
  idsUnicos(cliente.cargos, `${caminho}.cargos`, erros);
  idsUnicos(cliente.sistemas, `${caminho}.sistemas`, erros);
  idsUnicos(cliente.recursos, `${caminho}.recursos`, erros);
  idsUnicos(cliente.fluxos, `${caminho}.fluxos`, erros);
  cliente.fluxos.forEach((f, i) => {
    idsUnicos(f.atual.nodes, `${caminho}.fluxos[${i}].atual.nodes`, erros);
    if (f.proposto) idsUnicos(f.proposto.nodes, `${caminho}.fluxos[${i}].proposto.nodes`, erros);
  });
  return erros.length ? { ok: false, erros } : { ok: true, valor: cliente };
}

export function validarClientes(v: unknown, caminho = "clientes"): Resultado<Cliente[]> {
  if (!Array.isArray(v)) return { ok: false, erros: [`${caminho}: lista de clientes obrigatória`] };
  const erros: string[] = [];
  const clientes: Cliente[] = [];
  v.forEach((c, i) => {
    const r = validarCliente(c, `${caminho}[${i}]`);
    if (r.ok) clientes.push(r.valor);
    else erros.push(...r.erros);
  });
  idsUnicos(clientes, caminho, erros);
  return erros.length ? { ok: false, erros } : { ok: true, valor: clientes };
}
