import { agoraISO, novoId } from "./id.ts";
import type { Cenario, Cliente, DadosApp } from "./tipos.ts";
import { VERSAO_DADOS } from "./tipos.ts";
import type { Resultado } from "./validacao.ts";
import { validarClientes } from "./validacao.ts";

// Migrações em cadeia: v0.1 → v0.2 → v0.3. Cada passo trabalha sobre o objeto bruto
// (unknown) e preserva campos que não conhece; a validação só acontece no fim.
//
// v0.1: um único fluxo em IndexedDB, chave "main": { nodes, edges },
//       com data = { label, tempoMinutos, frequenciaMensal, custoHora }.
// v0.2: { versao: 2, clientes } com cliente.ferramentas e etapa.data.ferramentaIds.
// v0.3: ferramentas viram sistemas (logo, custo por uso) e cada atividade ganha um modo.

export const NOME_CLIENTE_MIGRADO = "Cliente migrado da v0.1";
export const NOME_FLUXO_MIGRADO = "Fluxo principal (v0.1)";

type Obj = Record<string, unknown>;

function paraNumero(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function ehObjeto(v: unknown): v is Obj {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function ehFormatoV01(v: unknown): v is { nodes: unknown[]; edges?: unknown[] } {
  return ehObjeto(v) && Array.isArray(v.nodes) && !("clientes" in v);
}

/** v0.1 → objeto no formato da v0.2. Converte a tarifa antiga para o campo manual. */
export function migrarV01paraV02(antigo: unknown): { versao: 2; clientes: Obj[] } | null {
  if (!ehFormatoV01(antigo)) return null;
  const agora = agoraISO();

  const nodes = antigo.nodes.filter(ehObjeto).map((n, i) => {
    const { custoHora, ...data } = ehObjeto(n.data) ? n.data : {};
    const pos = ehObjeto(n.position) ? n.position : {};
    return {
      ...n,
      id: typeof n.id === "string" ? n.id : String(n.id ?? `etapa-${i + 1}`),
      type: "etapa",
      position: { x: Number.isFinite(Number(pos.x)) ? Number(pos.x) : 0, y: Number.isFinite(Number(pos.y)) ? Number(pos.y) : 0 },
      data: {
        ...data,
        label: typeof data.label === "string" ? data.label : `Etapa ${i + 1}`,
        tempoMinutos: paraNumero(data.tempoMinutos),
        frequenciaMensal: paraNumero(data.frequenciaMensal),
        cargoId: null,
        // Na v0.1 o custo/hora era digitado na etapa: vira sobrescrita manual, valor idêntico.
        custoHoraManual: paraNumero(custoHora),
        ferramentaIds: [],
      },
    };
  });

  const edges = (antigo.edges ?? []).filter(ehObjeto).map((e, i) => ({
    ...e,
    id: typeof e.id === "string" ? e.id : `ligacao-${i + 1}`,
    source: String(e.source ?? ""),
    target: String(e.target ?? ""),
  }));

  return {
    versao: 2,
    clientes: [
      {
        id: novoId("cli-"),
        nome: NOME_CLIENTE_MIGRADO,
        cargos: [],
        ferramentas: [],
        recursos: [],
        fluxos: [
          {
            id: novoId("flx-"),
            nome: NOME_FLUXO_MIGRADO,
            atual: { nodes, edges },
            proposto: null,
            premissas: "",
            criadoEm: agora,
            atualizadoEm: agora,
          },
        ],
        criadoEm: agora,
        atualizadoEm: agora,
      },
    ],
  };
}

function migrarEtapaV02(n: unknown): unknown {
  if (!ehObjeto(n) || !ehObjeto(n.data)) return n;
  const { ferramentaIds, ...data } = n.data;
  const sistemaIds = Array.isArray(ferramentaIds) ? ferramentaIds : Array.isArray(data.sistemaIds) ? data.sistemaIds : [];
  return {
    ...n,
    data: {
      ...data,
      sistemaIds,
      // Regra da migração: quem já usava ferramenta vira Híbrida; o resto, Manual.
      modo: typeof data.modo === "string" ? data.modo : sistemaIds.length > 0 ? "hibrida" : "manual",
    },
  };
}

function migrarCenarioV02(c: unknown): unknown {
  if (!ehObjeto(c) || !Array.isArray(c.nodes)) return c;
  return { ...c, nodes: c.nodes.map(migrarEtapaV02) };
}

function migrarClienteV02(c: unknown): unknown {
  if (!ehObjeto(c)) return c;
  const { ferramentas, ...resto } = c;
  const lista = Array.isArray(ferramentas) ? ferramentas : Array.isArray(resto.sistemas) ? resto.sistemas : [];
  return {
    ...resto,
    sistemas: lista.map((f) => (ehObjeto(f) ? { logo: null, custoPorUso: null, ...f } : f)),
    fluxos: Array.isArray(c.fluxos)
      ? c.fluxos.map((f) =>
          ehObjeto(f) ? { ...f, atual: migrarCenarioV02(f.atual), proposto: f.proposto ? migrarCenarioV02(f.proposto) : f.proposto } : f,
        )
      : c.fluxos,
  };
}

/** Lista de clientes da v0.2 (bruta) → lista no formato da v0.3 (ainda bruta, falta validar). */
export function migrarClientesV02paraV03(clientes: unknown): unknown {
  return Array.isArray(clientes) ? clientes.map(migrarClienteV02) : clientes;
}

const prefixoExemplo = /^(?:\s*\[(?:TESTE|MODELO)\]\s*)+/;

export function limparNomeExemplo(nome: string): string {
  return prefixoExemplo.test(nome) ? nome.replace(prefixoExemplo, "").trim() || "Exemplo" : nome;
}

function marcarNome(item: Obj, campo: "nome" | "label"): Obj {
  const nome = item[campo];
  return typeof nome === "string" && prefixoExemplo.test(nome)
    ? { ...item, [campo]: limparNomeExemplo(nome), exemplo: true }
    : item;
}

// Os IDs gerados pelos modelos antigos preservam a origem mesmo após renomear o cliente.
const origensLegadas: Record<string, string> = {
  receb: "recebimento",
  armaz: "armazenagem",
  picking: "picking",
  invent: "inventario",
  exped: "expedicao",
  "armazem-ref": "armazem",
  "cd-exemplo": "cd-exemplo",
  devol: "devolucoes",
  pcp: "pcp",
  essenciais: "essenciais",
};

function migrarCenarioExemplo(cenario: unknown): unknown {
  if (!ehObjeto(cenario) || !Array.isArray(cenario.nodes)) return cenario;
  return {
    ...cenario,
    nodes: cenario.nodes.map((no: unknown) =>
      ehObjeto(no) && ehObjeto(no.data) ? { ...no, data: marcarNome(no.data, "label") } : no),
  };
}

function limparTextoExemplo(texto: unknown): unknown {
  return typeof texto === "string"
    ? texto.replace(prefixoExemplo, "").replace(/\[MODELO\]/g, "valores de exemplo")
    : texto;
}

export function migrarExemplos(clientes: unknown): unknown {
  if (!Array.isArray(clientes)) return clientes;
  return clientes.map((cliente: unknown) => {
    if (!ehObjeto(cliente)) return cliente;
    const migrado = { ...marcarNome(cliente, "nome") };
    const id = typeof cliente.id === "string" ? /^cli-modelo-(.+)-[a-z0-9]+$/.exec(cliente.id) : null;
    const origem = id && Object.hasOwn(origensLegadas, id[1]) ? origensLegadas[id[1]] : undefined;
    const origemLegada = origem && migrado.origemModelo === undefined;
    if (origemLegada) {
      migrado.origemModelo = origem;
      migrado.exemplo = true;
    }
    for (const campo of ["cargos", "sistemas", "recursos", "fluxos"] as const) {
      const itens = cliente[campo];
      if (!Array.isArray(itens)) continue;
      migrado[campo] = itens.map((item: unknown) => {
        if (!ehObjeto(item)) return item;
        const nomeado = marcarNome(item, "nome");
        const legado = origemLegada || migrado.nome !== cliente.nome || nomeado !== item;
        if (campo === "fluxos") {
          const fluxo = { ...nomeado };
          for (const cenario of ["atual", "proposto"]) {
            if (cenario in item) fluxo[cenario] = migrarCenarioExemplo(item[cenario]);
          }
          return legado && "premissas" in item ? { ...fluxo, premissas: limparTextoExemplo(item.premissas) } : fluxo;
        }
        return campo === "recursos" && legado && "notas" in item ? { ...nomeado, notas: limparTextoExemplo(item.notas) } : nomeado;
      });
    }
    return migrado;
  });
}

function semSelo<T extends { exemplo?: true }>(item: T): T {
  if (!("exemplo" in item)) return item;
  const copia = { ...item };
  delete copia.exemplo;
  return copia;
}

export function removerSelosExemplo(cliente: Cliente): Cliente {
  const limparCenario = (cenario: Cenario): Cenario => ({
    ...cenario,
    nodes: cenario.nodes.map((no) => no.data.exemplo ? { ...no, data: semSelo(no.data) } : no),
  });
  return {
    ...semSelo(cliente),
    cargos: cliente.cargos.map(semSelo),
    sistemas: cliente.sistemas.map(semSelo),
    recursos: cliente.recursos.map(semSelo),
    fluxos: cliente.fluxos.map((fluxo) => ({
      ...semSelo(fluxo),
      atual: limparCenario(fluxo.atual),
      proposto: fluxo.proposto && limparCenario(fluxo.proposto),
    })),
  };
}

/**
 * Leva clientes de qualquer versão conhecida (2 ou 3) para o formato atual e valida.
 * Versões futuras são recusadas.
 */
export function clientesParaVersaoAtual(versao: unknown, clientes: unknown): Resultado<DadosApp["clientes"]> {
  if (versao === 2) return validarClientes(migrarExemplos(migrarClientesV02paraV03(clientes)));
  if (versao === VERSAO_DADOS) return validarClientes(migrarExemplos(clientes));
  return { ok: false, erros: [`Versão de dados não suportada: ${String(versao)}.`] };
}

/** v0.1 → v0.3, passando pela v0.2. */
export function migrarV01(antigo: unknown): DadosApp | null {
  const v02 = migrarV01paraV02(antigo);
  if (!v02) return null;
  const r = clientesParaVersaoAtual(2, v02.clientes);
  return r.ok ? { versao: VERSAO_DADOS, clientes: r.valor } : null;
}

export type OrigemDados = "v03" | "migrado-v02" | "migrado-v01" | "exemplo";

function lerGravado(gravado: unknown, rotulo: string): DadosApp["clientes"] {
  const r = ehObjeto(gravado) ? clientesParaVersaoAtual(gravado.versao, gravado.clientes) : null;
  if (!r || !r.ok) {
    throw new Error(`Dados gravados da ${rotulo} estão corrompidos: ` + (r?.ok === false ? r.erros.join("\n") : "formato desconhecido"));
  }
  return r.valor.map((cliente) => cliente.origemModelo ? removerSelosExemplo(cliente) : cliente);
}

/**
 * Decide os dados iniciais a partir do que está gravado:
 * 1) dados da v0.3; 2) migração da v0.2; 3) migração do "main" da v0.1; 4) exemplo.
 * Se existir dado gravado mas inválido, lança erro (nunca sobrescrever dados do usuário).
 */
export function resolverDadosIniciais(
  gravadoV03: unknown,
  gravadoV02: unknown,
  gravadoV01: unknown,
  exemplo: () => DadosApp,
): { dados: DadosApp; origem: OrigemDados } {
  if (gravadoV03 !== undefined && gravadoV03 !== null) {
    return { dados: { versao: VERSAO_DADOS, clientes: lerGravado(gravadoV03, "v0.3") }, origem: "v03" };
  }
  if (gravadoV02 !== undefined && gravadoV02 !== null) {
    return { dados: { versao: VERSAO_DADOS, clientes: lerGravado(gravadoV02, "v0.2") }, origem: "migrado-v02" };
  }
  const migrado = migrarV01(gravadoV01);
  if (migrado) return { dados: migrado, origem: "migrado-v01" };
  return { dados: exemplo(), origem: "exemplo" };
}

/** Separa sem modificar o registro original; a quarentena mantém os clientes brutos. */
export function separarClientesIntegro(bruto: unknown) {
  let copia = bruto;
  if (typeof bruto === "string") {
    try { copia = JSON.parse(bruto); }
    catch { throw new Error("Não foi possível interpretar os dados como JSON válido. O registro original permanece intacto."); }
  }
  const fonte = ehFormatoV01(copia) ? migrarV01paraV02(copia) : copia;
  if (!ehObjeto(fonte) || !Array.isArray(fonte.clientes)) throw new Error("Formato de dados desconhecido.");
  const validos: DadosApp["clientes"] = [];
  const invalidos: { cliente: unknown; erros: string[] }[] = [];
  const ids = new Set<string>();
  for (const [indice, cliente] of fonte.clientes.entries()) {
    const r = clientesParaVersaoAtual(fonte.versao, [cliente]);
    if (!r.ok) {
      invalidos.push({ cliente, erros: r.erros.map((erro) => erro.replace(/^clientes\[0\]/, `clientes[${indice}]`)) });
    } else if (ids.has(r.valor[0].id)) {
      invalidos.push({ cliente, erros: [`clientes[${indice}].id: identificador duplicado`] });
    } else {
      ids.add(r.valor[0].id);
      validos.push(...r.valor);
    }
  }
  return { dados: { versao: VERSAO_DADOS, clientes: validos } satisfies DadosApp, invalidos };
}
