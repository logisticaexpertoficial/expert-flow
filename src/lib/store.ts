"use client";

import { adicionarLigacao } from "./conectar.ts";
import { ehAtividade, type NovaConexao } from "./elementos.ts";
import { aplicarPatchAtividades, type PatchAtividades } from "./tabela.ts";

import { create } from "zustand";
import {
  desfazer as desfazerHistorico,
  ehCampoDeTexto,
  historicoVazio,
  refazer as refazerHistorico,
  registrar,
  type Entrada as EntradaHistorico,
  type Historico,
} from "./historico.ts";
import { agoraISO } from "./id.ts";
import { t } from "./i18n/index.ts";
import type { OrigemDados } from "./migracao.ts";
import { carregarDados, guardarPendente, lerPendente, limparPendente, pedirArmazenamentoPersistente, salvarDados } from "./storage.ts";
import { aplicarEntrada as aplicarAtalho, type Entrada } from "./entrada.ts";
import { ehEstadoProposto } from "./estadoProposto.ts";
import { marcarNovas } from "./novasNoAtual.ts";
import { armazemLocal, gravarSessao, gravarVisaoFluxo, lerSessao, lerVisaoFluxo, resolverSessao } from "./sessao.ts";
import type { EstadoProposto, Cenario, Cliente, DadosApp, Fluxo, NomeCenario, TipoAtividade } from "./tipos.ts";

/**
 * Cadastros do cliente. Abrem como painel lateral (sheet) SOBRE o canvas — o desenho do fluxo
 * nunca sai da tela. null = nenhum cadastro aberto (só o canvas).
 */
export type Cadastro = "gente" | "recursos" | "sistemas";
export type EstadoSalvamento = "salvo" | "pendente" | "gravando" | "erro" | "outra-aba";

/**
 * Três eixos de cadastro (v0.5.5): Gente (quem executa: cargos, até a v0.5.4 "Times"),
 * Recursos (com o quê: equipamentos/ativos físicos) e Sistemas (em qual ferramenta).
 */
export const CADASTROS: { id: Cadastro; label: string; unidade: [string, string] }[] = [
  { id: "gente", get label() { return t("cadastro.gente"); }, get unidade(): [string, string] { return [t("comum.cargo"), t("comum.cargos")]; } },
  { id: "recursos", get label() { return t("cadastro.equipamentos"); }, get unidade(): [string, string] { return [t("comum.equipamento"), t("comum.equipamentos")]; } },
  { id: "sistemas", get label() { return t("cadastro.sistemas"); }, get unidade(): [string, string] { return [t("comum.sistema"), t("comum.sistemas")]; } },
];

/** Quantos itens o cadastro tem para o cliente (contagem dos atalhos do topo e da navegação). */
export function contagemCadastro(cliente: Pick<Cliente, "cargos" | "recursos" | "sistemas">, c: Cadastro): number {
  return c === "gente" ? cliente.cargos.length : c === "recursos" ? cliente.recursos.length : cliente.sistemas.length;
}

/** historico: false = mudança visual, sem Desfazer nem gravação. chave = agrupa gravações seguidas (digitar, arrastar). */
export type OpcoesGravacao = { historico?: boolean; chave?: string; passoIndependente?: boolean };

export type AvisoHistorico = { tipo: "desfazer" | "refazer" | "nada-desfazer" | "nada-refazer"; em: number };

type Estado = {
  dados: DadosApp | null;
  carregamento: "carregando" | "ok" | "erro";
  erroCarregamento: string | null;
  origem: OrigemDados | null;
  /** "outra-aba": outra aba gravou dados mais novos; esta aba para de salvar. */
  salvamento: EstadoSalvamento;
  revisaoBanco: number;
  recuperado: boolean;
  falhaCopia: boolean;
  persistencia: boolean | null | undefined;
  houveAlteracoes: boolean;
  /** Na recuperação, medições/seleções do canvas não autorizam substituir o original. */
  recuperacaoSemEdicao: boolean;
  clienteId: string | null;
  fluxoId: string | null;
  origemFluxos: string[];
  abrirSubprocesso: (id: string) => void;
  cenario: NomeCenario;
  /** Cadastro aberto no painel lateral (Gente/Recursos/Sistemas) ou null. */
  cadastro: Cadastro | null;
  /** Desenho (canvas), tabela das atividades ou comparativo Atual × Proposto. */
  visao: "desenho" | "comparativo" | "tabela";
  etapaSelecionadaId: string | null;

  /** Desfazer/Refazer global (Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y). */
  podeDesfazer: boolean;
  podeRefazer: boolean;
  avisoHistorico: AvisoHistorico | null;
  desfazer: () => boolean;
  refazer: () => boolean;
  /** Zera a pilha (ex.: dados trocados por inteiro). */
  limparHistorico: () => void;

  /** `entrada`: atalho de /app (?modelo= / ?novo=1), aplicado depois de ler os dados. */
  carregar: (entrada?: Entrada | null) => Promise<void>;
  selecionar: (
    p: Partial<Pick<Estado, "clienteId" | "fluxoId" | "cenario" | "cadastro" | "visao" | "etapaSelecionadaId" | "origemFluxos">>,
  ) => void;
  definirClientes: (fn: (clientes: Cliente[]) => Cliente[], op?: OpcoesGravacao) => void;
  atualizarCliente: (clienteId: string, fn: (c: Cliente) => Cliente, op?: OpcoesGravacao) => void;
  definirEstadoProposto: (fluxoId: string, estado: EstadoProposto) => void;
  atualizarFluxo: (clienteId: string, fluxoId: string, fn: (f: Fluxo) => Fluxo, op?: OpcoesGravacao) => void;
  atualizarAtividadesEmLote: (ids: readonly string[], patch: PatchAtividades) => void;
  conectarNoCenarioAberto: (conexao: NovaConexao) => void;
  /** Altera o cenário (Atual/Proposto) aberto no momento. */
  definirTipoAtividade: (id: string, tipo: TipoAtividade | undefined) => void;
  atualizarCenarioAberto: (fn: (c: Cenario) => Cenario, op?: OpcoesGravacao) => void;
};

let timer: ReturnType<typeof setTimeout> | null = null;
// Avisa as outras abas quando esta grava, para uma não sobrescrever a outra.
let canal: BroadcastChannel | null = null;
const ID_ABA = Math.random().toString(36).slice(2);
let iniciado = false;

// Campo focado no momento da gravação: digitar no mesmo campo agrupa num só "desfazer".
const idsCampos = new WeakMap<Element, number>();
let proximoIdCampo = 1;
function chaveDoCampoFocado(): string | null {
  if (typeof document === "undefined") return null;
  const el = document.activeElement;
  if (!el || !ehCampoDeTexto(el)) return null;
  if (!idsCampos.has(el)) idsCampos.set(el, proximoIdCampo++);
  return `campo:${idsCampos.get(el)}`;
}

export const useBlueprint = create<Estado>((set, get) => {
  let gravando = false;
  let revisao = 0;
  let ultimoConteudo: string | undefined;
  const atrasos = [2000, 5000, 10000];
  let tentativa = 0;

  function reagendarAposErro() {
    set({ salvamento: "erro" });
    if (!timer && tentativa < atrasos.length && get().salvamento === "erro") {
      timer = setTimeout(gravarAgora, atrasos[tentativa++]);
      timer.unref?.();
    }
  }

  function bloquear() {
    if (timer) clearTimeout(timer);
    timer = null;
    set({ salvamento: "outra-aba" });
  }
  function agendarSalvamento() {
    if (get().salvamento === "outra-aba") return;
    tentativa = 0;
    revisao = Math.max(revisao, get().revisaoBanco) + 1;
    if (!gravando && get().salvamento !== "erro") set({ salvamento: "pendente" });
    if (timer) clearTimeout(timer);
    timer = setTimeout(gravarAgora, 400);
  }
  function limparPendenteDestaAba() {
    const copia = lerPendente();
    if ((copia as { aba?: string } | undefined)?.aba === ID_ABA) limparPendente();
  }
  async function gravarAgora() {
    timer = null;
    if (gravando) return;
    const { dados, carregamento, salvamento, revisaoBanco } = get();
    if (!dados || carregamento !== "ok" || salvamento === "outra-aba") return;
    const conteudo = JSON.stringify(dados);
    if (conteudo === ultimoConteudo) {
      tentativa = 0;
      limparPendenteDestaAba();
      set({ salvamento: "salvo" });
      return;
    }
    const registro = { ...dados, revisao, aba: ID_ABA };
    gravando = true;
    set({ salvamento: "gravando" });
    const resultado = await salvarDados(registro, revisaoBanco);
    gravando = false;
    if (get().salvamento === "outra-aba") return;
    if (resultado === "conflito") return bloquear();
    if (resultado === "salvo") {
      ultimoConteudo = conteudo;
      tentativa = 0;
      set({ revisaoBanco: registro.revisao, salvamento: registro.revisao === revisao ? "salvo" : "pendente" });
      canal?.postMessage({ tipo: "salvo", aba: ID_ABA, revisao: registro.revisao });
    } else if (registro.revisao === revisao) reagendarAposErro();
    if (registro.revisao !== revisao && !timer) void gravarAgora();
  }
  function gravarSePendente() {
    const { dados, carregamento, salvamento, revisaoBanco } = get();
    if (!dados || carregamento !== "ok" || salvamento === "outra-aba" || salvamento === "salvo") return;
    if (timer) clearTimeout(timer);
    if (!gravando && JSON.stringify(dados) === ultimoConteudo) {
      timer = null;
      limparPendenteDestaAba();
      set({ salvamento: "salvo" });
      return;
    }
    const copia = { ...dados, revisao, base: revisaoBanco, aba: ID_ABA };
    if (!guardarPendente(copia)) set({ falhaCopia: true });
    void gravarAgora();
  }
  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", gravarSePendente);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") gravarSePendente();
    });
  }

  // ---------- Desfazer/Refazer ----------
  let historico: Historico<Cliente[]> = historicoVazio();
  // Gravações na mesma tarefa do navegador (ex.: excluir nó dispara nós + ligações) viram um passo só.
  let loteAberto = false;
  function alvoVisao(clienteId: string | null, fluxoId: string | null, clientes = get().dados?.clientes) {
    const fluxo = clientes?.find((c) => c.id === clienteId)?.fluxos.find((f) => f.id === fluxoId);
    return clienteId && fluxo ? { clienteId, fluxoId: fluxo.id, temProposto: !!fluxo.proposto } : null;
  }

  const selecaoAtual = () => {
    const { clienteId, fluxoId, cenario } = get();
    return { clienteId, fluxoId, cenario };
  };
  const flags = () => ({ podeDesfazer: historico.passado.length > 0, podeRefazer: historico.futuro.length > 0 });

  function registrarHistorico(anteriores: Cliente[], chave: string | null, passoIndependente = false) {
    historico = registrar(historico, { valor: anteriores, selecao: selecaoAtual() }, {
      agora: Date.now(),
      chave: passoIndependente ? null : chave,
      mesmoLote: loteAberto && !passoIndependente,
    });
    if (!loteAberto) {
      loteAberto = true;
      setTimeout(() => (loteAberto = false), 0);
    }
  }

  function aplicarEntrada(e: EntradaHistorico<Cliente[]>) {
    const { dados, etapaSelecionadaId } = get();
    if (!dados) return;
    const clientes = e.valor;
    const cliente = clientes.find((c) => c.id === e.selecao.clienteId) ?? clientes[0] ?? null;
    const fluxo = cliente?.fluxos.find((f) => f.id === e.selecao.fluxoId) ?? cliente?.fluxos[0] ?? null;
    const cenario = e.selecao.cenario === "proposto" && fluxo?.proposto ? "proposto" : "atual";
    const aberto = fluxo ? (cenario === "proposto" ? fluxo.proposto! : fluxo.atual) : null;
    loteAberto = false;
    set({
      dados: { ...dados, clientes },
      clienteId: cliente?.id ?? null,
      fluxoId: fluxo?.id ?? null,
      cenario,
      etapaSelecionadaId: etapaSelecionadaId && aberto?.nodes.some((n) => n.id === etapaSelecionadaId) ? etapaSelecionadaId : null,
      ...flags(),
    });
    agendarSalvamento();
  }

  function definirClientes(fn: (clientes: Cliente[]) => Cliente[], op: OpcoesGravacao = {}) {
    const { dados, carregamento } = get();
    if (!dados) return;
    const clientes = fn(dados.clientes);
    if (clientes === dados.clientes) return;
    if (op.historico !== false && carregamento === "ok") registrarHistorico(dados.clientes, op.chave ?? chaveDoCampoFocado(), op.passoIndependente);
    const edicao = op.historico !== false;
    const protegido = get().recuperacaoSemEdicao && !edicao;
    set({ dados: { ...dados, clientes }, houveAlteracoes: get().houveAlteracoes || edicao, recuperacaoSemEdicao: protegido, ...flags() });
    if (edicao) agendarSalvamento();
  }

  function atualizarCliente(clienteId: string, fn: (c: Cliente) => Cliente, op?: OpcoesGravacao) {
    definirClientes((cs) => cs.map((c) => (c.id === clienteId ? { ...fn(c), atualizadoEm: op?.historico === false ? c.atualizadoEm : agoraISO() } : c)), op);
  }

  function atualizarFluxo(clienteId: string, fluxoId: string, fn: (f: Fluxo) => Fluxo, op?: OpcoesGravacao) {
    atualizarCliente(
      clienteId,
      (c) => ({
        ...c,
        fluxos: c.fluxos.map((f) => (f.id === fluxoId ? { ...fn(f), atualizadoEm: op?.historico === false ? f.atualizadoEm : agoraISO() } : f)),
      }),
      op,
    );
  }

  function abrirAtalho(entrada: Entrada) {
    const { dados } = get();
    if (!dados) return;
    const r = aplicarAtalho(dados.clientes, entrada);
    if (r.clientes !== dados.clientes) {
      // O atalho não vira um passo de Desfazer. O cliente novo entra também nos estados já guardados,
      // para o Ctrl+Z desfazer edições anteriores sem remover o que acabou de ser aberto.
      const novos = r.clientes.slice(dados.clientes.length);
      const comNovos = (e: EntradaHistorico<Cliente[]>) => ({ ...e, valor: [...e.valor, ...novos] });
      historico = { ...historico, passado: historico.passado.map(comNovos), futuro: historico.futuro.map(comNovos) };
      set({ dados: { ...dados, clientes: r.clientes }, houveAlteracoes: true, recuperacaoSemEdicao: false });
      agendarSalvamento();
    }
    get().selecionar({ clienteId: r.clienteId, fluxoId: r.fluxoId, cadastro: null, etapaSelecionadaId: null });
  }

  return {
    dados: null,
    carregamento: "carregando",
    erroCarregamento: null,
    origem: null,
    salvamento: "salvo",
    revisaoBanco: 0,
    recuperado: false,
    falhaCopia: false,
    persistencia: undefined,
    houveAlteracoes: false,
    recuperacaoSemEdicao: false,
    clienteId: null,
    fluxoId: null,
    origemFluxos: [],
    abrirSubprocesso: (id) => { const s = get(); s.selecionar({ fluxoId: id, origemFluxos: [...s.origemFluxos, ...(s.fluxoId ? [s.fluxoId] : [])], etapaSelecionadaId: null }); },
    cenario: "atual",
    cadastro: null,
    visao: "desenho",
    etapaSelecionadaId: null,
    podeDesfazer: false,
    podeRefazer: false,
    avisoHistorico: null,

    desfazer: () => {
      const { dados } = get();
      const r = dados ? desfazerHistorico(historico, { valor: dados.clientes, selecao: selecaoAtual() }) : null;
      if (!r) {
        set({ avisoHistorico: { tipo: "nada-desfazer", em: Date.now() } });
        return false;
      }
      historico = r.historico;
      aplicarEntrada(r.entrada);
      set({ avisoHistorico: { tipo: "desfazer", em: Date.now() } });
      return true;
    },
    refazer: () => {
      const { dados } = get();
      const r = dados ? refazerHistorico(historico, { valor: dados.clientes, selecao: selecaoAtual() }) : null;
      if (!r) {
        set({ avisoHistorico: { tipo: "nada-refazer", em: Date.now() } });
        return false;
      }
      historico = r.historico;
      aplicarEntrada(r.entrada);
      set({ avisoHistorico: { tipo: "refazer", em: Date.now() } });
      return true;
    },

    limparHistorico: () => {
      historico = historicoVazio();
      loteAberto = false;
      set({ ...flags(), avisoHistorico: null });
    },

    carregar: async (entrada) => {
      // Idempotente: navegar entre páginas não recarrega por cima de um salvamento pendente.
      if (get().dados) { if (entrada) abrirAtalho(entrada); return; }
      if (iniciado) return;
      iniciado = true;
      if (!canal && typeof BroadcastChannel !== "undefined") {
        canal = new BroadcastChannel("ops-blueprint-br");
        canal.onmessage = (e: MessageEvent<{ tipo: string; aba: string; revisao: number }>) => {
          if (e.data?.tipo === "salvo" && e.data.aba !== ID_ABA && e.data.revisao > get().revisaoBanco && get().dados) {
            bloquear();
          }
        };
      }
      try {
        let carga = await carregarDados();
        let falhou = false;
        // Navegador zerado: o atalho ocupa o lugar do exemplo inicial (nada salvo é substituído).
        // `noExemplo` = o que o atalho abriu no lugar do exemplo; null = ainda falta aplicar.
        let noExemplo: ReturnType<typeof aplicarAtalho> | null = null;
        if (entrada && carga.origem === "exemplo" && !carga.recuperado) {
          noExemplo = aplicarAtalho([], entrada);
          carga = { ...carga, dados: { ...carga.dados, clientes: noExemplo.clientes } };
        }
        // Duas abas abertas juntas devem receber os mesmos IDs do exemplo ou da migração.
        // Inicializar o banco não é edição e não envia aviso às outras abas.
        if (carga.origem !== "v03" && !carga.recuperado) {
          const primeira = { ...carga.dados, revisao: carga.base + 1, aba: ID_ABA };
          const resultado = await salvarDados(primeira, carga.base);
          if (resultado === "conflito") {
            // Outra aba gravou primeiro: o atalho é reaplicado sobre os dados dela (sem duplicar).
            carga = await carregarDados();
            noExemplo = null;
          }
          if (resultado === "salvo") carga = { ...carga, base: primeira.revisao, revisao: primeira.revisao };
          falhou = resultado === "erro";
        }
        const { dados, origem, recuperado, base } = carga;
        revisao = falhou ? base + 1 : carga.revisao;
        ultimoConteudo = falhou || recuperado ? undefined : JSON.stringify(dados);
        const armazem = armazemLocal();
        const pedida = noExemplo && { clienteId: noExemplo.clienteId, fluxoId: noExemplo.fluxoId, cenario: "atual" as const, visao: "desenho" as const };
        const sessao = resolverSessao(dados.clientes, pedida ?? lerSessao(armazem));
        set({
          dados,
          origem,
          revisaoBanco: base,
          recuperado,
          carregamento: "ok",
          clienteId: sessao.clienteId,
          fluxoId: sessao.fluxoId,
          ...lerVisaoFluxo(armazem, alvoVisao(sessao.clienteId, sessao.fluxoId, dados.clientes)),
        });
        // UX-05: a partir daqui, lembra onde o usuário está (só ids; não mexe nos dados nem no backup).
        useBlueprint.subscribe((e, ant) => {
          if (e.clienteId === ant.clienteId && e.fluxoId === ant.fluxoId && e.cenario === ant.cenario && e.visao === ant.visao) return;
          if (e.carregamento !== "ok") return;
          gravarSessao(armazem, { clienteId: e.clienteId, fluxoId: e.fluxoId, cenario: e.cenario, visao: e.visao });
        });
        // Sem isto o F5 voltaria ao primeiro fluxo do modelo, e não ao que o atalho abriu.
        if (pedida) gravarSessao(armazem, sessao);
        if (recuperado) agendarSalvamento();
        else if (falhou) reagendarAposErro();
        if (entrada && !noExemplo) abrirAtalho(entrada);
        void pedirArmazenamentoPersistente().then((persistencia) => set({ persistencia }));
      } catch (e) {
        set({ carregamento: "erro", erroCarregamento: e instanceof Error ? e.message : String(e) });
      }
    },

    selecionar: (p) => {
      const s = get();
      const navegando = "fluxoId" in p || "clienteId" in p;
      const alvo = alvoVisao(p.clienteId === undefined ? s.clienteId : p.clienteId, p.fluxoId === undefined ? s.fluxoId : p.fluxoId);
      const armazem = armazemLocal();
      if (navegando) {
        set({ origemFluxos: [], ...lerVisaoFluxo(armazem, alvo), ...p });
        return;
      }
      set(p);
      if (alvo && (p.cenario !== undefined || p.visao !== undefined)) gravarVisaoFluxo(armazem, alvo, get());
    },
    definirClientes,
    atualizarCliente,
    atualizarFluxo,
    definirEstadoProposto: (fluxoId, estado) => {
      if (!ehEstadoProposto(estado)) return;
      const cliente = get().dados?.clientes.find((c) => c.fluxos.some((f) => f.id === fluxoId));
      const fluxo = cliente?.fluxos.find((f) => f.id === fluxoId);
      if (!cliente || !fluxo?.proposto || fluxo.estadoProposto === estado) return;
      atualizarFluxo(cliente.id, fluxoId, (f) => ({ ...f, estadoProposto: estado }));
    },

    atualizarAtividadesEmLote: (ids, patch) => {
      const { dados, clienteId, fluxoId, cenario } = get();
      const fluxo = dados?.clientes.find((c) => c.id === clienteId)?.fluxos.find((f) => f.id === fluxoId);
      if (!fluxo) return;
      const aberto = cenario === "proposto" && fluxo.proposto ? fluxo.proposto : fluxo.atual;
      const alterado = aplicarPatchAtividades(aberto, ids, patch);
      if (alterado !== aberto) get().atualizarCenarioAberto(() => alterado);
    },

    conectarNoCenarioAberto: (conexao) => get().atualizarCenarioAberto((c) => adicionarLigacao(c, conexao)),

    definirTipoAtividade: (id, tipo) => get().atualizarCenarioAberto((c) => {
      const alvo = c.nodes.find((n) => n.id === id);
      if (!alvo || !ehAtividade(alvo) || alvo.data.tipoAtividade === tipo) return c;
      const data = { ...alvo.data };
      if (tipo === undefined) delete data.tipoAtividade;
      else data.tipoAtividade = tipo;
      return { ...c, nodes: c.nodes.map((n) => n === alvo ? { ...n, data } : n) };
    }),

    atualizarCenarioAberto: (fn, op) => {
      const { clienteId, fluxoId, cenario, dados } = get();
      if (!clienteId || !fluxoId) return;
      const fluxo = dados?.clientes.find((c) => c.id === clienteId)?.fluxos.find((f) => f.id === fluxoId);
      if (!fluxo) return;
      const proposto = cenario === "proposto" ? fluxo.proposto : null;
      const campo = proposto ? "proposto" : "atual";
      const atual = proposto ?? fluxo.atual;
      const editado = fn(atual);
      const proximo = !proposto && fluxo.proposto && editado !== atual ? marcarNovas(atual, editado) : editado;
      if (proximo !== atual) atualizarFluxo(clienteId, fluxoId, (f) => ({ ...f, [campo]: proximo }), op);
    },
  };
});

export function useClienteAtual(): Cliente | null {
  return useBlueprint((s) => s.dados?.clientes.find((c) => c.id === s.clienteId) ?? null);
}

export function useFluxoAtual(): Fluxo | null {
  const cliente = useClienteAtual();
  const fluxoId = useBlueprint((s) => s.fluxoId);
  return cliente?.fluxos.find((f) => f.id === fluxoId) ?? null;
}
