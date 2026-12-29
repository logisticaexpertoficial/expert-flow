"use client";

import Comparativo from "./Comparativo";
import { foco } from "@/lib/foco";
import { arquivoExcedeLimite } from "@/lib/limitesEntrada";
import { brl as formatarBRL, dataLocal } from "@/lib/i18n/formato";
import { textoModelo } from "@/lib/i18n/modelosEn";
import { useI18n } from "./IdiomaProvider";

import PreviaFluxo from "./PreviaFluxo";
import RelatorioConsultoria from "./RelatorioConsultoria";
import SeloExemplo from "./SeloExemplo";
import { limparNomeExemplo } from "@/lib/migracao";
import type { Cliente, Fluxo } from "@/lib/tipos";
import { useFocoNoModal } from "./useFocoNoModal";
import { useEffect, useMemo, useRef, useState } from "react";
import { BookmarkPlus, Download, Layers, Trash2, Upload, X } from "lucide-react";
import { baixarJSON } from "@/lib/download";
import { marcaPreenchida } from "@/lib/marca";
import {
  criarPacoteConsultor,
  EXTENSAO_PACOTE_CONSULTOR,
  lerPacoteConsultor,
  marcaPrecisaConfirmar,
  nomeArquivoPacoteConsultor,
} from "@/lib/pacoteConsultor";
import { plural } from "@/lib/formato";
import { clienteDeModeloUsuario, criarModeloUsuario, resumoModeloUsuario, usarModeloNoCliente, type ModeloUsuario } from "@/lib/modelosUsuario";
import { useRegistros } from "@/lib/registros";
import { useDialogo } from "./Dialogo";
import {
  adicionarEssenciaisAoCliente,
  adicionarModeloAoCliente,
  criarClienteDeModelo,
  criarCopiaModelo,
  encontrarClienteDeModelo,
  criarClienteEssenciais,
  MODELOS,
  MODELOS_ESSENCIAIS,
  resumoEssenciais,
  resumoModelo,
  type IdModelo,
} from "@/lib/modelos";
import { armazemLocal, gravarVisaoFluxo, lerVisaoFluxo } from "@/lib/sessao";
import { usePreferencias } from "@/lib/preferencias";
import { useBlueprint, useClienteAtual, useFluxoAtual } from "@/lib/store";

type Previa = { cliente: Cliente; fluxoId: string; origem?: string };
type VisaoPrevia = "atual" | "proposto" | "comparativo";

function alvoPrevia(modelo: Previa, fluxo: Fluxo) {
  return {
    clienteId: `previa:${modelo.origem ?? modelo.cliente.nome}`,
    fluxoId: String(modelo.cliente.fluxos.indexOf(fluxo)),
    temProposto: !!fluxo.proposto,
  };
}
const acaoSecundaria = `max-w-full [overflow-wrap:anywhere] rounded-md px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-100 ${foco}`;
const acaoPrincipal = `rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 ${foco}`;

type Aba = "prontos" | "meus";

/** Modelos por área: criar cliente novo ou adicionar o fluxo ao cliente aberto. Nada é sobrescrito. */
export default function ModelosDialog() {
  const { t, idioma } = useI18n();
  const aberto = usePreferencias((s) => s.modelosAbertos);
  const abrirModelos = usePreferencias((s) => s.abrirModelos);
  const definirClientes = useBlueprint((s) => s.definirClientes);
  const clientes = useBlueprint((s) => s.dados?.clientes);
  const atualizarCliente = useBlueprint((s) => s.atualizarCliente);
  const selecionar = useBlueprint((s) => s.selecionar);
  const cliente = useClienteAtual();
  const fluxoAberto = useFluxoAtual();
  const { pedirTexto, confirmar, escolher } = useDialogo();
  const meus = useRegistros((s) => s.modelos);
  const carregarRegistros = useRegistros((s) => s.carregar);
  const salvarModelo = useRegistros((s) => s.salvarModelo);
  const removerModelo = useRegistros((s) => s.removerModelo);
  const marca = useRegistros((s) => s.marca);
  const importarPacote = useRegistros((s) => s.importarPacote);
  const caixa = useRef<HTMLDivElement>(null);
  const arquivoPacote = useRef<HTMLInputElement>(null);
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [fluxoPreviaId, setFluxoPreviaId] = useState<string | null>(null);
  const [cenarioPrevia, setCenarioPrevia] = useState<VisaoPrevia>("atual");
  const [relatorioPrevia, setRelatorioPrevia] = useState(false);
  const [statusPacote, setStatusPacote] = useState<{ erro: boolean; texto: string } | null>(null);
  /** Aba escolhida; null = automática (Meus se houver modelos salvos, senão Prontos). */
  const [aba, setAba] = useState<Aba | null>(null);
  const resumos = useMemo(() => (aberto ? new Map(MODELOS.map((m) => [m.id, resumoModelo(m.id)])) : null), [aberto]);
  const pacote = useMemo(() => (aberto ? resumoEssenciais() : null), [aberto]);

  useEffect(() => {
    if (aberto) void carregarRegistros();
    else {
      setAba(null);
      setPrevia(null);
      setRelatorioPrevia(false);
      setStatusPacote(null);
    }
  }, [aberto, carregarRegistros]);

  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (relatorioPrevia) setRelatorioPrevia(false);
      else if (previa) setPrevia(null);
      else abrirModelos(false);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto, abrirModelos, previa, relatorioPrevia]);

  useFocoNoModal(caixa, aberto && !!resumos && !!pacote);

  useEffect(() => {
    if (previa) caixa.current?.focus();
  }, [previa]);

  if (!aberto || !resumos || !pacote) return null;

  const abrirFluxo = (clienteId: string, fluxoId: string) =>
    selecionar({ clienteId, fluxoId, cadastro: null, etapaSelecionadaId: null });

  const abrirClienteModelo = (c: Cliente, fluxoId: string) => {
    const fluxo = c.fluxos.find((f) => f.id === fluxoId) ?? c.fluxos[0];
    if (fluxo) abrirFluxo(c.id, fluxo.id);
    else selecionar({ clienteId: c.id, fluxoId: null, cadastro: null, visao: "desenho", etapaSelecionadaId: null });
    abrirModelos(false);
  };
  const copiar = async (modelo: Previa) => {
    const { cliente: c, fluxoId } = modelo;
    const existente = () => encontrarClienteDeModelo(useBlueprint.getState().dados?.clientes ?? [], c.origemModelo);
    const escolherCopia = async (salvo: Cliente) => {
      const escolha = await escolher(t("modelos.jaExiste", { nome: salvo.nome }), {
        titulo: t("modelos.criarCopia"),
        principal: t("modelos.criarNovaCopia"),
        alternativa: t("modelos.abrirExistente"),
      });
      if (escolha === "alternativa") abrirClienteModelo(salvo, fluxoId);
      return escolha === "confirmado";
    };
    const salvo = existente();
    if (salvo && !(await escolherCopia(salvo))) return;
    const nomes = new Set(useBlueprint.getState().dados?.clientes.map((cliente) => cliente.nome));
    const base = c.nome;
    let sugestao = base;
    for (let numero = 2; nomes.has(sugestao); numero++) sugestao = `${base} (${numero})`;
    const nome = await pedirTexto(t("modelos.nomeCliente"), sugestao);
    if (!nome) return;
    const concorrente = salvo ? undefined : existente();
    if (concorrente && !(await escolherCopia(concorrente))) return;
    definirClientes((cs) => criarCopiaModelo(cs, c, limparNomeExemplo(nome), !!(salvo || concorrente)));
    abrirClienteModelo(c, fluxoId);
  };
  const abrirFluxoPrevia = (modelo: Previa, fluxoId: string) => {
    setRelatorioPrevia(false);
    setFluxoPreviaId(fluxoId);
    const fluxo = modelo.cliente.fluxos.find((f) => f.id === fluxoId);
    const salvo = lerVisaoFluxo(armazemLocal(), fluxo ? alvoPrevia(modelo, fluxo) : null);
    setCenarioPrevia(salvo.visao === "comparativo" ? "comparativo" : salvo.cenario);
  };
  const mostrarPrevia = (modelo: Previa) => {
    abrirFluxoPrevia(modelo, modelo.fluxoId);
    setPrevia(modelo);
  };
  const acoes = (criar: () => Previa, rotulo: string, origem: string) => {
    const existente = encontrarClienteDeModelo(clientes ?? [], origem);
    const acao = existente ? t("modelos.abrirExistente") : t("modelos.criarNovoCliente");
    return <>
      <button onClick={() => mostrarPrevia({ ...criar(), origem })} aria-label={`${t("modelos.verExemplo")}: ${rotulo}`} className={acaoSecundaria}>{t("modelos.verExemplo")}</button>
      <button onClick={() => existente ? abrirClienteModelo(existente, "") : void copiar(criar())}
        aria-label={`${acao}: ${rotulo}`} className={acaoPrincipal}>
        {acao}
      </button>
    </>;
  };
  const adicionar = (id: IdModelo) => {
    if (!cliente) return;
    const r = adicionarModeloAoCliente(cliente, id);
    atualizarCliente(cliente.id, () => r.cliente);
    abrirFluxo(cliente.id, r.fluxoId);
    abrirModelos(false);
  };

  const adicionarEssenciais = () => {
    if (!cliente) return;
    const r = adicionarEssenciaisAoCliente(cliente);
    atualizarCliente(cliente.id, () => r.cliente);
    abrirFluxo(cliente.id, r.fluxoId);
    abrirModelos(false);
  };
  const usarMeu = (m: ModeloUsuario) => {
    if (!cliente) return;
    const r = usarModeloNoCliente(cliente, m);
    atualizarCliente(cliente.id, () => r.cliente);
    abrirFluxo(cliente.id, r.fluxoId);
    abrirModelos(false);
  };
  const salvarAberto = async () => {
    if (!cliente || !fluxoAberto) return;
    const nome = (await pedirTexto(t("modelos.nomeModelo"), limparNomeExemplo(fluxoAberto.nome)))?.trim();
    if (!nome) return;
    await salvarModelo(criarModeloUsuario(cliente, fluxoAberto.id, nome));
    setAba("meus");
  };
  const temPacote = meus.length > 0 || marcaPreenchida(marca);
  const exportarPacote = () => {
    baixarJSON(nomeArquivoPacoteConsultor(), criarPacoteConsultor(meus, marca));
    setStatusPacote({
      erro: false,
      texto: t("modelos.exportado", { lista: `${plural(meus.length, t("modelos.modelo"), t("modelos.modelosPlural"))}${marcaPreenchida(marca) ? ` ${t("modelos.maisMarca")}` : ""}` }),
    });
  };
  const importarArquivo = async (arquivo: File | undefined) => {
    if (!arquivo) return;
    setAba("meus");
    if (arquivoExcedeLimite(arquivo)) return setStatusPacote({ erro: true, texto: t("erro.tamanho") });
    const r = lerPacoteConsultor(await arquivo.text());
    if (!r.ok) return setStatusPacote({ erro: true, texto: r.erros.join(" ") });
    const p = r.valor;
    let trocar = marcaPreenchida(p.marca);
    if (marcaPrecisaConfirmar(marca, p.marca))
      trocar = await confirmar(
        t("modelos.outraMarca", { nova: p.marca.nome || p.marca.empresa || t("modelos.semNome"), atual: marca.nome || marca.empresa || t("modelos.semNome") }),
        false,
      );
    const s = await importarPacote(p, trocar);
    if (!s.ok) return setStatusPacote({ erro: true, texto: t("modelos.falhaGravar") });
    const partes = [
      s.novos ? plural(s.novos, t("modelos.novo"), t("modelos.novos")) : t("modelos.nenhumNovo"),
      s.repetidos ? plural(s.repetidos, t("modelos.jaExistia"), t("modelos.jaExistiam")) : "",
      s.marcaTrocada ? t("modelos.marcaAtualizada") : marcaPreenchida(p.marca) ? t("modelos.marcaMantida") : "",
      p.descartados ? plural(p.descartados, t("modelos.invalido"), t("modelos.invalidos")) : "",
    ].filter(Boolean);
    setStatusPacote({ erro: false, texto: t("modelos.importado", { lista: partes.join(" · ") }) });
  };
  const remover = async (m: ModeloUsuario) => {
    if (await confirmar(t("modelos.confirmarExcluir", { nome: m.nome }))) await removerModelo(m.id);
  };

  const abaAtual: Aba = aba ?? (meus.length > 0 ? "meus" : "prontos");
  const outros = MODELOS.filter((m) => !m.essencial);
  const destaque = outros.filter((m) => resumos.get(m.id)!.fluxos > 1);
  const porArea = outros.filter((m) => resumos.get(m.id)!.fluxos <= 1);
  const ABAS: { id: Aba; rotulo: string; total: number }[] = [
    { id: "prontos", rotulo: t("modelos.abaProntos"), total: MODELOS.length },
    { id: "meus", rotulo: t("modelos.meus"), total: meus.length },
  ];

  const cartaoPronto = (m: (typeof MODELOS)[number], largo: boolean) => {
    const r = resumos.get(m.id)!;
    const texto = textoModelo(m, idioma);
    const titulo = texto.nome;
    return (
      <li
        key={m.id}
        data-testid={`modelo-${m.id}`}
        className={`group flex flex-col rounded-xl border border-gray-200 bg-white p-4 transition hover:border-blue-300 hover:shadow-sm ${largo ? "sm:col-span-2" : ""}`}
      >
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full bg-gray-100 px-2 py-0.5 text-micro font-medium text-gray-600 ${m.referencia ? "cursor-help" : ""}`}
            title={m.referencia ? `${t("modelos.referencia")}: ${m.referencia}` : undefined}
            data-testid={m.referencia ? "referencia-modelo" : undefined}
          >
            {texto.frente ?? texto.area}
          </span>
          {r.fluxos > 1 && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-micro font-medium text-blue-700">{r.fluxos} {t("comum.fluxos")} · {t("modelos.cicloCompleto")}</span>}
        </div>
        <h4 className="mt-2.5 text-destaque font-semibold leading-snug text-gray-900">{titulo}</h4>
        <p className={`mt-1 text-sm leading-relaxed text-gray-600 ${largo ? "" : "line-clamp-2"}`} title={texto.descricao}>{texto.descricao}</p>
        <p className="mt-2 text-xs text-gray-500" data-testid="vinculos-modelo" title={t("modelos.vinculos")}>
          {plural(r.atividades, t("comum.atividade"), t("comum.atividades"))} · {plural(r.cargos, t("comum.cargo"), t("comum.cargos"))} · {plural(r.recursos, t("comum.equipamento"), t("comum.equipamentos"))} · {plural(r.sistemas, t("comum.sistema"), t("comum.sistemas"))}
        </p>
        <p className="mt-1 text-xs tabular-nums text-gray-500">
          {t("comum.atual")} {formatarBRL(r.atualMensal, "mês")}
          {r.economiaMensal !== null && <span className="text-economia"> · {t("modelos.economia")} {formatarBRL(r.economiaMensal, "mês")}</span>}
        </p>
        <div aria-hidden="true" className="flex-1" />
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-3">
          {acoes(() => {
            const c = criarClienteDeModelo(m.id);
            return { cliente: c, fluxoId: c.fluxos[c.fluxos.length - 1].id };
          }, titulo, m.id)}
          {cliente && !m.somenteClienteNovo && (
            <button onClick={() => adicionar(m.id)} aria-label={`${t("modelos.usarEm", { nome: cliente.nome })}: ${titulo}`} className={acaoSecundaria}>
              {t("modelos.usarEm", { nome: cliente.nome })}
            </button>
          )}
        </div>
      </li>
    );
  };

  const fluxoPrevia = previa?.cliente.fluxos.find((f) => f.id === fluxoPreviaId);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-950/60 p-4 backdrop-blur-[2px] max-sm:p-2" onPointerDown={(e) => e.target === e.currentTarget && abrirModelos(false)}>
      <div
        ref={caixa}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modelos"
        data-testid="modelos-dialogo"
        className={`flex w-full flex-col overflow-hidden rounded-xl bg-white shadow-2xl outline-none ring-1 ring-black/5 ${previa ? "h-[94dvh] max-w-screen-2xl" : "h-[min(85vh,760px)] max-w-4xl"}`}
      >
        {previa && fluxoPrevia ? <>
          <header className="shrink-0 border-b p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="titulo-modelos" className="mr-auto text-lg font-semibold">{previa.cliente.nome}</h2>
              <SeloExemplo />
              <button onClick={() => { setRelatorioPrevia(false); setPrevia(null); }} className={acaoSecundaria}>{t("modelos.sair")}</button>
              <button onClick={() => void copiar({ ...previa, fluxoId: fluxoPrevia.id })} className={acaoPrincipal}>
                {t("modelos.criarCopia")}
              </button>
            </div>
            <p className="mt-2 text-sm text-gray-600">{t("modelos.soVisualizacao")}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
              <label>{t("visao.fluxo")} <select className="max-w-full rounded-md border p-1" value={fluxoPrevia.id}
                onChange={(e) => abrirFluxoPrevia(previa, e.target.value)}>
                {previa.cliente.fluxos.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
              </select></label>
              <label>{t("visao.cenario")} <select className="rounded-md border p-1" value={cenarioPrevia} disabled={relatorioPrevia}
                onChange={(e) => {
                  const visao = e.target.value as VisaoPrevia;
                  setCenarioPrevia(visao);
                  gravarVisaoFluxo(armazemLocal(), alvoPrevia(previa, fluxoPrevia), {
                    cenario: visao === "proposto" ? "proposto" : "atual",
                    visao: visao === "comparativo" ? "comparativo" : "desenho",
                  });
                }}>
                <option value="atual">{t("comum.atual")}</option>
                {fluxoPrevia.proposto && <>
                  <option value="proposto">{t("comum.proposto")}</option>
                  <option value="comparativo">{t("comum.atualXProposto")}</option>
                </>}
              </select></label>
              <button type="button" className={acaoSecundaria} aria-expanded={relatorioPrevia} onClick={() => setRelatorioPrevia(!relatorioPrevia)}>
                {relatorioPrevia ? t("modelos.voltar") : t("modelos.abrirRelatorio")}
              </button>
            </div>
          </header>
          {relatorioPrevia && (
            <div className="min-h-0 flex-1 overflow-auto bg-gray-100 p-2 sm:p-4" aria-label={t("modelos.relatorioExemplo")} role="region" tabIndex={0}>
              <RelatorioConsultoria fluxo={fluxoPrevia} cliente={previa.cliente} somenteLeitura />
            </div>
          )}
          <div className={relatorioPrevia ? "hidden" : "flex min-h-0 flex-1 flex-col"}>
            {cenarioPrevia === "comparativo" ? (
              <div className="min-h-0 flex-1 overflow-auto p-4"><Comparativo fluxo={fluxoPrevia} cliente={previa.cliente} tituloComo="h3" /></div>
            ) : (
              <PreviaFluxo key={`${fluxoPrevia.id}-${cenarioPrevia}`} fluxo={fluxoPrevia} cliente={previa.cliente}
                nomeCenario={cenarioPrevia} abrirFluxo={(id) => abrirFluxoPrevia(previa, id)}
                criarCopia={() => void copiar({ ...previa, fluxoId: fluxoPrevia.id })} />
            )}
          </div>
        </> : <>
        {/* Cabeçalho fixo: título, explicação curta, alternância Prontos | Meus. */}
        <header className="shrink-0 border-b px-6 pb-0 pt-5 max-sm:px-4">
          <div className="flex items-start gap-4">
            <div className="mr-auto min-w-0">
              <h2 id="titulo-modelos" className="text-lg font-semibold text-gray-900">{t("modelos.titulo")}</h2>
              <p className="mt-0.5 text-sm text-gray-500">{t("modelos.intro")}</p>
            </div>
            <button onClick={() => abrirModelos(false)} aria-label={t("modelos.fechar")} className={`-mr-1 shrink-0 rounded-md p-1.5 text-gray-600 hover:bg-gray-100 hover:text-gray-800 ${foco}`}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <div role="tablist" aria-label={t("modelos.tipo")} className="mt-4 flex gap-5">
            {ABAS.map((a) => {
              const ativa = abaAtual === a.id;
              return (
                <button
                  key={a.id}
                  role="tab"
                  id={`aba-modelos-${a.id}`}
                  aria-selected={ativa}
                  aria-controls={`conteudo-modelos-${a.id}`}
                  onClick={() => setAba(a.id)}
                  className={`-mb-px flex items-center gap-1.5 border-b-2 pb-2.5 text-sm ${foco} ${ativa ? "border-blue-600 font-semibold text-gray-900" : "border-transparent text-gray-500 hover:text-gray-800"}`}
                >
                  {a.rotulo}
                  <span className={`rounded-full px-1.5 text-micro tabular-nums ${ativa ? "bg-blue-50 text-blue-700" : "bg-gray-100 text-gray-600"}`}>{a.total}</span>
                </button>
              );
            })}
          </div>
        </header>

        <input
          ref={arquivoPacote}
          type="file"
          accept={`${EXTENSAO_PACOTE_CONSULTOR},application/json,.json`}
          className="hidden"
          data-testid="arquivo-pacote-consultor"
          onChange={(e) => {
            void importarArquivo(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        {/* Corpo com rolagem própria: o cabeçalho e as abas ficam no lugar. */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-gray-50/70 px-6 py-5 max-sm:px-4">
          {abaAtual === "prontos" ? (
            <section id="conteudo-modelos-prontos" role="tabpanel" aria-labelledby="aba-modelos-prontos" data-testid="modelos-prontos">
              <div data-testid="modelos-essenciais">
                <h3 className="text-sm font-semibold text-gray-900">{t("modelos.essenciais")}</h3>
                <p className="mb-3 mt-0.5 text-xs text-gray-500">
                  {t("modelos.essenciaisTexto")}
                </p>
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {MODELOS_ESSENCIAIS.map((m) => cartaoPronto(m, false))}
                  <li data-testid="modelo-pacote-essenciais" className="flex flex-col rounded-xl border border-dashed border-blue-300 bg-blue-50/40 p-4">
                    <div className="flex items-center gap-2">
                      <Layers size={14} aria-hidden="true" className="text-blue-600" />
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-micro font-medium text-blue-700">{pacote.fluxos} {t("comum.fluxos")}</span>
                    </div>
                    <h4 className="mt-2.5 text-destaque font-semibold leading-snug text-gray-900">{t("modelos.cincoDeUmaVez")}</h4>
                    <p className="mt-1 text-sm leading-relaxed text-gray-600">{t("modelos.cincoTexto")}</p>
                    <p className="mt-3 text-xs tabular-nums text-economia">{t("modelos.economiaSomada")} {formatarBRL(pacote.economiaMensal, "mês")}</p>
                    <div aria-hidden="true" className="flex-1" />
                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-blue-100 pt-3">
                      {acoes(() => {
                        const c = criarClienteEssenciais();
                        return { cliente: c, fluxoId: c.fluxos[0].id };
                      }, t("modelos.asCinco"), "essenciais")}
                      {cliente && <button onClick={adicionarEssenciais} aria-label={`${t("modelos.usarCinco", { nome: cliente.nome })}: ${t("modelos.asCinco")}`} className={acaoSecundaria}>{t("modelos.usarCinco", { nome: cliente.nome })}</button>}
                    </div>
                  </li>
                </ul>
              </div>
              <div className="mt-6" data-testid="modelos-mais">
                <h3 className="mb-3 text-sm font-semibold text-gray-900">{t("modelos.mais")}</h3>
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {destaque.map((m) => cartaoPronto(m, true))}
                  {porArea.map((m) => cartaoPronto(m, m.id === "cd-exemplo"))}
                </ul>
              </div>
              <p className="mt-4 text-xs text-gray-500">{t("modelos.valoresExemplo")}</p>
            </section>
          ) : (
            <section id="conteudo-modelos-meus" role="tabpanel" aria-labelledby="aba-modelos-meus" aria-label={t("modelos.meus")} data-testid="meus-modelos">
              <div className="mb-3 flex items-center gap-1">
                <p className="mr-auto text-sm text-gray-600">{t("modelos.meusTexto")}</p>
                <button
                  onClick={exportarPacote}
                  disabled={!temPacote}
                  title={temPacote ? t("modelos.dicaExportar", { ext: EXTENSAO_PACOTE_CONSULTOR }) : t("modelos.dicaSemPacote")}
                  className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-gray-700 hover:bg-white hover:shadow-sm disabled:cursor-not-allowed disabled:text-gray-500 disabled:hover:bg-transparent disabled:hover:shadow-none ${foco}`}
                >
                  <Download size={14} aria-hidden="true" /> {t("modelos.exportar")}
                </button>
                <button
                  onClick={() => arquivoPacote.current?.click()}
                  title={t("modelos.dicaImportar", { ext: EXTENSAO_PACOTE_CONSULTOR })}
                  className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-gray-700 hover:bg-white hover:shadow-sm ${foco}`}
                >
                  <Upload size={14} aria-hidden="true" /> {t("modelos.importar")}
                </button>
              </div>
              {statusPacote && (
                <p role="status" data-testid="pacote-status" className={`mb-3 rounded-md px-3 py-2 text-xs ${statusPacote.erro ? "bg-red-50 text-red-700" : "bg-economia-fundo text-economia-escuro"}`}>
                  {statusPacote.texto}
                </p>
              )}
              {cliente && fluxoAberto && (
                <button
                  onClick={salvarAberto}
                  title={t("modelos.dicaSalvar", { nome: fluxoAberto.nome })}
                  className={`mb-3 flex w-full items-center gap-3 rounded-xl border border-dashed border-blue-300 bg-white px-4 py-3 text-left hover:border-blue-400 hover:bg-blue-50/50 ${foco}`}
                >
                  <BookmarkPlus size={18} aria-hidden="true" className="shrink-0 text-blue-600" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-blue-800">{t("modelos.salvarAberto")}</span>
                    <span className="block truncate text-xs text-gray-500">{fluxoAberto.nome}</span>
                  </span>
                </button>
              )}
              {meus.length === 0 ? (
                <div className="rounded-xl border border-dashed bg-white px-4 py-8 text-center">
                  <p className="text-sm font-medium text-gray-700">{t("modelos.nenhumSeu")}</p>
                  <p className="mt-1 text-xs text-gray-500">{t("modelos.nenhumSeuTexto")}</p>
                  <button onClick={() => setAba("prontos")} className={`mt-3 rounded-md px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 ${foco}`}>
                    {t("modelos.verProntos")} →
                  </button>
                </div>
              ) : (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {meus.map((m) => {
                    const r = resumoModeloUsuario(m);
                    return (
                      <li key={m.id} data-testid="modelo-usuario" className="flex flex-col rounded-xl border border-gray-200 bg-white p-4 transition hover:border-blue-300 hover:shadow-sm">
                        <div className="flex items-start gap-2">
                          <h4 className="mr-auto min-w-0 break-words text-destaque font-semibold leading-snug text-gray-900">{m.nome}</h4>
                          <button onClick={() => remover(m)} aria-label={`${t("modelos.excluir")} ${m.nome}`} title={t("modelos.excluir")} className={`-mr-1 -mt-1 shrink-0 rounded-md p-1.5 text-gray-600 hover:bg-red-50 hover:text-red-600 ${foco}`}>
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                        <p className="mt-1 text-xs text-gray-500">
                          {plural(r.atividades, t("comum.atividade"), t("comum.atividades"))}
                          {r.fluxos > 1 ? ` · ${plural(r.fluxos - 1, t("modelos.subprocesso"), t("modelos.subprocessos"))}` : ""}
                          {r.temProposto ? ` · ${t("modelos.comProposto")}` : ""}
                        </p>
                        <p className="text-xs text-gray-500">{t("modelos.salvoEm")} {dataLocal(m.criadoEm)}</p>
                        <div aria-hidden="true" className="flex-1" />
                        <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-3">
                          {acoes(() => {
                            const c = clienteDeModeloUsuario(m);
                            return { cliente: c, fluxoId: c.fluxos[0].id };
                          }, m.nome, `usuario:${m.id}`)}
                          {cliente && <button onClick={() => usarMeu(m)} aria-label={`${t("modelos.usarEm", { nome: cliente.nome })}: ${m.nome}`} className={acaoSecundaria}>{t("modelos.usarEm", { nome: cliente.nome })}</button>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
        </div>
        </>}
      </div>
    </div>
  );
}
