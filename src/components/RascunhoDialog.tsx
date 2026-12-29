"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useIA } from "@/lib/ia/estado";
import OrganizarComIA from "./OrganizarComIA";
import { useFocoNoModal } from "./useFocoNoModal";
import { AlertTriangle, Diamond, FileText, X } from "lucide-react";
import { formatarDuracao, formatarNumero, plural } from "@/lib/formato";
import { usePreferencias } from "@/lib/preferencias";
import {
  acrescentarAoCenario,
  aplicarEquivalencias,
  passosDoRamo,
  cargosPendentes,
  EXEMPLO_RASCUNHO,
  fluxoDeRascunho,
  lerRascunho,
  LIMITE_TEXTO_RASCUNHO,
  AVISO_RASCUNHO_LONGO,
  rascunhoParaCenario,
  resumoRascunho,
  type PassoLido,
} from "@/lib/rascunho";
import { useBlueprint, useClienteAtual, useFluxoAtual } from "@/lib/store";
import { useI18n } from "./IdiomaProvider";

type Destino = "novo" | "acrescentar" | "substituir";

/** Cola um processo em texto e gera um rascunho de fluxo (offline, determinístico). Nunca apaga sem confirmar. */
export default function RascunhoDialog() {
  const { t, idioma } = useI18n();
  const aberto = usePreferencias((s) => s.rascunhoAberto);
  const abrirRascunho = usePreferencias((s) => s.abrirRascunho);
  const cliente = useClienteAtual();
  const fluxo = useFluxoAtual();
  const cenarioNome = useBlueprint((s) => s.cenario);
  const atualizarCliente = useBlueprint((s) => s.atualizarCliente);
  const atualizarCenarioAberto = useBlueprint((s) => s.atualizarCenarioAberto);
  const selecionar = useBlueprint((s) => s.selecionar);
  const [texto, setTexto] = useState("");
  const [destino, setDestino] = useState<Destino>("novo");
  const [confirmar, setConfirmar] = useState(false);
  const caixa = useRef<HTMLTextAreaElement>(null);
  const modal = useRef<HTMLDivElement>(null);

  const textoRecuperado = useIA((s) => s.textoRecuperado);
  const usarTextoRecuperado = useIA((s) => s.usarTextoRecuperado);
  // Volta do login da IA: devolve ao campo o que a pessoa estava escrevendo.
  useEffect(() => {
    if (textoRecuperado === null) return;
    const recuperado = usarTextoRecuperado();
    if (recuperado) setTexto((atual) => atual || recuperado);
  }, [textoRecuperado, usarTextoRecuperado]);
  useEffect(() => setEquivalencias({}), [texto]);
  useEffect(() => {
    if (!aberto) return;
    setConfirmar(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && abrirRascunho(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto, abrirRascunho]);

  const cadastroBase = useMemo(() => ({ cargos: cliente?.cargos ?? [], sistemas: cliente?.sistemas ?? [] }), [cliente]);
  // `idioma` entra nas dependências porque os avisos da leitura saem no idioma ativo.
  const lidoBase = useMemo(() => {
    void idioma;
    return texto.trim() && texto.length <= 10 * LIMITE_TEXTO_RASCUNHO ? lerRascunho(texto, cadastroBase) : null;
  }, [texto, cadastroBase, idioma]);
  // Escolhas da prévia: "[Conferente]" é o mesmo cargo que "Conferente Sênior" (nome novo → id do cadastro).
  const [equivalencias, setEquivalencias] = useState<Record<string, string>>({});
  const lido = useMemo(() => (lidoBase ? aplicarEquivalencias(lidoBase, equivalencias) : null), [lidoBase, equivalencias]);
  const sugestoes = useMemo(() => {
    const m = new Map<string, { id: string; nome: string }>();
    if (!lidoBase) return [] as { novo: string; id: string; nome: string }[];
    const passos = lidoBase.itens.flatMap((i) => (i.tipo === "passo" ? [i.passo] : [...passosDoRamo(i.sim), ...passosDoRamo(i.nao)]));
    for (const p of passos) {
      if (!p.cargoNovo || !p.parecidoCom || equivalencias[p.cargoNovo]) continue;
      const c = cadastroBase.cargos.find((x) => x.nome === p.parecidoCom);
      if (c) m.set(p.cargoNovo, { id: c.id, nome: c.nome });
    }
    return [...m].map(([novo, c]) => ({ novo, ...c }));
  }, [lidoBase, equivalencias, cadastroBase]);
  const resumo = useMemo(() => (lido ? resumoRascunho(lido, rascunhoParaCenario(lido, cadastroBase)) : null), [lido, cadastroBase]);

  useFocoNoModal(modal, aberto && !!cliente, caixa);

  if (!aberto || !cliente) return null;
  const nomeCenario = cenarioNome === "proposto" && fluxo?.proposto ? "Proposto" : "Atual";
  const cenarioAberto = fluxo ? (nomeCenario === "Proposto" ? fluxo.proposto! : fluxo.atual) : null;
  const temConteudo = (cenarioAberto?.nodes.length ?? 0) > 0;
  const cenarioExibido = nomeCenario === "Proposto" ? t("comum.proposto") : t("comum.atual");
  const excedeLimite = texto.length > LIMITE_TEXTO_RASCUNHO;
  const podeGerar = !!lido && lido.itens.length > 0 && !excedeLimite;

  const gerar = () => {
    if (!lido || !podeGerar) return;
    if (destino === "substituir" && temConteudo && !confirmar) {
      setConfirmar(true);
      return;
    }
    // Cargos citados em [colchete] e ausentes do cadastro entram como Pendentes (R$ 0 até preencher).
    const novos = cargosPendentes(lido, cadastroBase);
    const cadastro = { ...cadastroBase, cargos: [...cadastroBase.cargos, ...novos] };
    if (novos.length) atualizarCliente(cliente.id, (c) => ({ ...c, cargos: [...c.cargos, ...novos] }));
    if (destino === "novo" || !fluxo) {
      const f = fluxoDeRascunho(lido, cadastro);
      atualizarCliente(cliente.id, (c) => ({ ...c, fluxos: [...c.fluxos, f] }));
      selecionar({ fluxoId: f.id, cenario: "atual", visao: "desenho", cadastro: null, etapaSelecionadaId: null });
    } else if (destino === "acrescentar") {
      atualizarCenarioAberto((c) => acrescentarAoCenario(c, lido, cadastro));
      selecionar({ visao: "desenho", etapaSelecionadaId: null });
    } else {
      atualizarCenarioAberto(() => rascunhoParaCenario(lido, cadastro));
      selecionar({ visao: "desenho", etapaSelecionadaId: null });
    }
    setTexto("");
    setConfirmar(false);
    abrirRascunho(false);
  };

  const opcao = (v: Destino, rotulo: string, ajuda: string, desabilitada = false) => (
    <label className={`flex items-start gap-2 rounded-md p-2 ring-1 ${destino === v ? "bg-blue-50 ring-blue-300" : "ring-gray-200"} ${desabilitada ? "opacity-50" : "cursor-pointer"}`}>
      <input type="radio" name="destino-rascunho" value={v} checked={destino === v} disabled={desabilitada} onChange={() => (setDestino(v), setConfirmar(false))} className="mt-0.5" />
      <span>
        <span className="block font-medium text-gray-800">{rotulo}</span>
        <span className="block text-xs text-gray-500">{ajuda}</span>
      </span>
    </label>
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-900/40 p-4" onPointerDown={(e) => e.target === e.currentTarget && abrirRascunho(false)}>
      <div ref={modal} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="titulo-rascunho" className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex items-start gap-3 border-b px-6 py-4">
          <FileText size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-blue-600" />
          <div className="mr-auto">
            <h2 id="titulo-rascunho" className="text-lg font-semibold">{t("rascunho.titulo")}</h2>
            <p className="text-sm text-gray-600">{t("rascunho.intro")}<span className="max-sm:hidden"> {t("rascunho.introOffline")}</span></p>
          </div>
          <button onClick={() => abrirRascunho(false)} aria-label={t("rascunho.fechar")} className="rounded-md p-1 text-gray-600 hover:bg-gray-100">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="grid min-h-0 flex-1 gap-4 overflow-auto p-6 max-md:auto-rows-max max-sm:p-4 md:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-2 md:min-h-0">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="texto-rascunho" className="font-medium text-gray-700">{t("rascunho.processo")}</label>
              <button onClick={() => setTexto(EXEMPLO_RASCUNHO)} className="text-blue-600 hover:underline">{t("rascunho.usarExemplo")}</button>
            </div>
            <textarea
              id="texto-rascunho"
              ref={caixa}
              value={texto}
              onChange={(e) => (setTexto(e.target.value), setConfirmar(false))}
              rows={12}
              spellCheck={false}
              placeholder={"Recebimento\n1. Conferir nota fiscal (10 min, 300x/mês)\n2. Lançar no ERP (5 min)\n3. Se houver divergência, avisar o comprador\n4. Senão, armazenar"}
              className="min-h-[14rem] flex-1 rounded-md border p-3 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p data-testid="contador-rascunho" role={excedeLimite ? "alert" : undefined} className={`text-micro ${excedeLimite ? "font-medium text-red-700" : "text-gray-500"}`}>
              {excedeLimite ? AVISO_RASCUNHO_LONGO(texto.length) : `${texto.length.toLocaleString(idioma)} / ${LIMITE_TEXTO_RASCUNHO.toLocaleString(idioma)} ${t("rascunho.caracteres")}`}
            </p>
            <OrganizarComIA texto={texto} cadastro={cadastroBase} onTexto={(novo) => { setTexto(novo); setConfirmar(false); }} />
            <p className="text-micro text-gray-500">{t("rascunho.dicas")}</p>
          </div>
          <div className="flex min-w-0 flex-col gap-3 text-sm md:min-h-0">
            <section aria-label={t("rascunho.previa")} data-testid="previa-rascunho" className="min-h-[8rem] flex-1 overflow-auto rounded-md bg-gray-50 p-3 ring-1 ring-gray-200">
              {!lido ? (
                <p className="text-xs text-gray-500">{t("rascunho.previaVazia")}</p>
              ) : (
                <>
                  {lido.titulo && <p className="mb-1 text-xs font-medium text-gray-700">{lido.titulo}</p>}
                  {resumo && (
                    <p className="mb-2 text-xs text-gray-600" data-testid="resumo-rascunho">
                      {plural(resumo.atividades, t("comum.atividade"), t("comum.atividades"))} · {plural(resumo.decisoes, t("rascunho.decisao"), t("rascunho.decisoes"))} · {plural(resumo.ligacoes, t("rascunho.ligacao"), t("rascunho.ligacoes"))}
                    </p>
                  )}
                  <ol className="space-y-1 text-xs">
                    {lido.itens.map((it, i) =>
                      it.tipo === "passo" ? (
                        <li key={i}><Passo p={it.passo} /></li>
                      ) : (
                        <li key={i} className="rounded-md bg-white p-1.5 ring-1 ring-gray-200">
                          <span className="flex items-center gap-1 font-medium text-gray-800"><Diamond size={11} aria-hidden="true" className="text-gray-500" /> {it.pergunta}</span>
                          <div className="ml-4 mt-0.5 space-y-0.5">
                            {it.sim.map((p, j) => <div key={`s${j}`}><span className="text-economia">{t("rascunho.sim")}:</span> <RamoPasso p={p} /></div>)}
                            {it.nao.map((p, j) => <div key={`n${j}`}><span className="text-red-700">{t("rascunho.nao")}:</span> <RamoPasso p={p} /></div>)}
                          </div>
                        </li>
                      ),
                    )}
                  </ol>
                  {sugestoes.length > 0 && (
                    <ul className="mt-2 space-y-1 text-micro" aria-label={t("rascunho.sugestoesCargo")}>
                      {sugestoes.map((g) => (
                        <li key={g.novo} className="flex flex-wrap items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-blue-900">
                          <span>{t("rascunho.mesmoCargo", { novo: g.novo, nome: g.nome })}</span>
                          <button type="button" data-testid={`usar-cargo-${g.id}`} onClick={() => setEquivalencias((e) => ({ ...e, [g.novo]: g.id }))} className="rounded-md border border-blue-300 bg-white px-1.5 py-0.5 font-medium hover:bg-blue-100">
                            {t("rascunho.usar")} “{g.nome}”
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {lido.avisos.length > 0 && (
                    <ul className="mt-2 space-y-0.5 text-micro text-amber-800">
                      {lido.avisos.map((a) => <li key={a} className="flex gap-1"><AlertTriangle size={11} aria-hidden="true" className="mt-0.5 shrink-0" />{a}</li>)}
                    </ul>
                  )}
                </>
              )}
            </section>
            <fieldset className="space-y-1.5">
              <legend className="mb-1 text-xs font-medium text-gray-700">{t("rascunho.onde")}</legend>
              {opcao("novo", t("rascunho.novo"), t("rascunho.novoAjuda"))}
              {opcao("acrescentar", t("rascunho.acrescentar", { cenario: cenarioExibido }), fluxo ? t("rascunho.acrescentarAjuda", { nome: fluxo.nome }) : t("rascunho.abraFluxo"), !fluxo)}
              {opcao("substituir", t("rascunho.substituir", { cenario: cenarioExibido }), temConteudo ? t("rascunho.substituirAjuda") : t("rascunho.vazio"), !fluxo)}
            </fieldset>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t px-6 py-3">
          {confirmar && (
            <p role="alert" className="mr-auto text-xs text-red-700">
              {t("rascunho.alerta", { lista: plural(cenarioAberto?.nodes.length ?? 0, t("rascunho.elemento"), t("rascunho.elementos")), cenario: cenarioExibido, nome: fluxo?.nome ?? "" })}
            </p>
          )}
          <button onClick={() => abrirRascunho(false)} className="rounded-md px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100">{t("comum.cancelar")}</button>
          <button
            onClick={gerar}
            disabled={!podeGerar}
            className={`rounded-md px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40 ${confirmar ? "bg-red-600 hover:bg-red-700" : "bg-blue-600 hover:bg-blue-700"}`}
          >
            {confirmar ? t("rascunho.confirmar") : t("rascunho.gerar")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Passo de um ramo: se for uma decisão aninhada, mostra a pergunta e os próprios Sim/Não. */
function RamoPasso({ p }: { p: PassoLido }) {
  const { t } = useI18n();
  if (!p.sub) return <Passo p={p} />;
  return (
    <span className="inline-block rounded-md bg-gray-50 px-1 ring-1 ring-gray-200" data-testid="decisao-aninhada">
      <span className="flex items-center gap-1 font-medium text-gray-800"><Diamond size={11} aria-hidden="true" className="text-gray-500" /> {p.sub.pergunta}</span>
      <span className="ml-3 block space-y-0.5">
        {p.sub.sim.map((q, j) => <span key={`s${j}`} className="block"><span className="text-economia">{t("rascunho.sim")}:</span> <Passo p={q} /></span>)}
        {p.sub.nao.map((q, j) => <span key={`n${j}`} className="block"><span className="text-red-700">{t("rascunho.nao")}:</span> <Passo p={q} /></span>)}
      </span>
    </span>
  );
}

function Passo({ p }: { p: PassoLido }) {
  const { t } = useI18n();
  if (p.soVolta) return <span className="text-gray-800">↩ {t("rascunho.voltaPasso")} {p.voltaPara} <span className="text-gray-500">{t("rascunho.retrabalho")}</span></span>;
  const extras = [
    p.tempoMinutos !== null ? formatarDuracao(p.tempoMinutos) : null,
    p.frequenciaMensal !== null ? `${formatarNumero(p.frequenciaMensal)}${t("rascunho.xMes")}${p.frequenciaHerdada ? "*" : ""}` : null,
    p.modo === "automatica" ? t("rascunho.automatica") : null,
    p.voltaPara ? `↩ ${t("rascunho.passo")} ${p.voltaPara}` : null,
  ].filter(Boolean);
  return (
    <span className="text-gray-800">
      {p.texto}
      {extras.length > 0 && <span className="text-gray-500"> · {extras.join(" · ")}</span>}
      {p.tempoMinutos === null && p.modo !== "automatica" && <span className="text-amber-700"> · {t("rascunho.semTempo")}</span>}
    </span>
  );
}
