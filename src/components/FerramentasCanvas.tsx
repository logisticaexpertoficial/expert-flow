"use client";
import { carregarRascunho } from "./DialogosSobDemanda";

import { useEffect, useState } from "react";
import { ChevronsLeft, ChevronsRight, Circle, Diamond, Disc, Eye, FileText, HelpCircle, Info, Layers, Link2, MoreVertical, Plus, Rows3, Sparkles, X, Zap, type LucideIcon } from "lucide-react";
import { INFO_MARCA, LEGENDA_PONTOS, REGRA_CUSTO_CARD, ROTULO_CUSTO_CARD, type MarcaVisivel } from "@/lib/coloracao";
import { identidadeCargo } from "@/lib/coresCargo";
import { COR_HANDOFF, ICONE_HANDOFF } from "@/lib/handoffs";
import { ehAtividade, INFO_ELEMENTO } from "@/lib/elementos";
import { formatarBRL, formatarHoras, plural } from "@/lib/formato";
import { resumoLente } from "@/lib/lente";
import { INFO_MODO, ORDEM_MODOS } from "@/lib/modos";
import { usePreferencias } from "@/lib/preferencias";
import { INFO_TIPO_ATIVIDADE, ORDEM_TIPOS_ATIVIDADE } from "@/lib/tipoAtividade";
import type { Cenario, Cliente, TipoNo } from "@/lib/tipos";
import IconeModo from "./IconeModo";
import IconeTipoAtividade from "./IconeTipoAtividade";

const ICONE_ELEMENTO: Record<TipoNo, LucideIcon> = {
  etapa: Plus,
  inicio: Circle,
  fim: Disc,
  decisao: Diamond,
  subprocesso: Layers,
  raia: Rows3,
};

/**
 * Paleta flutuante (dentro do canvas): só ícones, com nome acessível e dica.
 * v0.7.0 — No celular mostra só "Atividade" e "Mais elementos" (o resto abre sob demanda).
 */
const CHAVE_PALETA_NOMES = "opsbp:paleta-nomes:v1";

export function Paleta({ onAdicionar, ativo = null, bloqueada = false }: { onAdicionar: (tipo: TipoNo) => void; ativo?: TipoNo | null; bloqueada?: boolean }) {
  const abrirRascunho = usePreferencias((s) => s.abrirRascunho);
  const [mais, setMais] = useState(false);
  // UX-11: nome ao lado do ícone (a partir de 1280 px), recolhível; a escolha fica lembrada. No celular segue só ícones.
  const [nomes, setNomes] = useState(true);
  useEffect(() => {
    try {
      const g = localStorage.getItem(CHAVE_PALETA_NOMES);
      setNomes(g === null ? window.innerWidth >= 1280 : g === "1");
    } catch { setNomes(window.innerWidth >= 1280); }
  }, []);
  const alternarNomes = () => setNomes((v) => { const n = !v; try { localStorage.setItem(CHAVE_PALETA_NOMES, n ? "1" : "0"); } catch { /* sem armazenamento */ } return n; });
  const extra = mais ? "" : "max-sm:hidden";
  const classe = `flex h-8 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50 ${nomes ? `w-auto justify-start gap-2 px-2 ${mais ? "" : "max-sm:w-8 max-sm:justify-center max-sm:px-0"}` : `w-8 justify-center ${mais ? "max-sm:w-auto max-sm:justify-start max-sm:gap-2 max-sm:px-3" : ""}`}`;
  const rotuloVisivel = (t: string) => (nomes || mais ? <span className={`whitespace-nowrap text-xs font-medium ${mais ? "" : "max-sm:hidden"} ${nomes ? "" : "sm:hidden"}`}>{t}</span> : null);
  return (
    <nav
      aria-label="Elementos do fluxograma"
      className="flex flex-col gap-1 rounded-lg border bg-white/95 p-1 shadow-sm"
    >
      {(Object.keys(INFO_ELEMENTO) as TipoNo[]).map((tipo) => {
        const Icone = ICONE_ELEMENTO[tipo];
        return (
          <button
            key={tipo}
            disabled={bloqueada}
            draggable={!bloqueada}
            onDragStart={(e) => e.dataTransfer.setData("application/blueprint", tipo)}
            onClick={() => {
              onAdicionar(tipo);
              setMais(false);
            }}
            aria-label={tipo === "raia" ? "Desenhar fase" : INFO_ELEMENTO[tipo].rotulo}
            aria-pressed={tipo === "raia" ? ativo === "raia" : undefined}
            title={
              tipo === "raia"
                ? `Desenhar fase: ${INFO_ELEMENTO.raia.descricao} Clique e arraste no desenho para criar a fase (os quadros não se mexem). Arrastar este botão solta uma fase pronta.`
                : `${INFO_ELEMENTO[tipo].rotulo}: ${INFO_ELEMENTO[tipo].descricao} Clique ou arraste para o desenho.`
            }
            className={`${classe} ${tipo === "etapa" ? "bg-blue-600 text-white hover:bg-blue-700" : ativo === tipo ? "bg-blue-100 text-blue-700 ring-1 ring-blue-400" : `text-gray-600 hover:bg-gray-100 hover:text-gray-900 ${extra}`}`}
          >
            <Icone size={16} aria-hidden="true" />
            {rotuloVisivel(tipo === "raia" ? "Desenhar fase" : INFO_ELEMENTO[tipo].rotulo)}
          </button>
        );
      })}
      <span aria-hidden="true" className={`mx-1 my-0.5 border-t ${extra}`} />
      <button disabled={bloqueada} onMouseEnter={() => { void carregarRascunho(); }} onFocus={() => { void carregarRascunho(); }} onClick={() => {
          abrirRascunho(true);
          setMais(false);
        }}
        aria-label="Rascunho a partir de texto"
        title="Rascunho a partir de texto: cole o processo em passos e gere o desenho."
        className={`${classe} text-gray-600 hover:bg-gray-100 hover:text-gray-900 ${extra}`}
      >
        <FileText size={16} aria-hidden="true" />
        {rotuloVisivel("Rascunho")}
      </button>
      <button
        onClick={alternarNomes}
        aria-pressed={nomes}
        aria-label={nomes ? "Recolher nomes da paleta" : "Mostrar nomes da paleta"}
        title={nomes ? "Recolher nomes (só ícones)" : "Mostrar nomes ao lado dos ícones"}
        data-testid="paleta-alternar-nomes"
        className={`${classe} text-gray-600 hover:bg-gray-100 hover:text-gray-900 max-sm:hidden`}
      >
        {nomes ? <ChevronsLeft size={16} aria-hidden="true" /> : <ChevronsRight size={16} aria-hidden="true" />}
        {rotuloVisivel("Recolher")}
      </button>
      <button
        onClick={() => setMais((v) => !v)}
        aria-expanded={mais}
        aria-label={mais ? "Menos elementos" : "Mais elementos"}
        title="Início, Fim, Decisão, Subprocesso, Fase e rascunho por texto"
        className={`${classe} hidden text-gray-600 hover:bg-gray-100 max-sm:flex ${mais ? "bg-blue-50 text-blue-700" : ""}`}
      >
        <MoreVertical size={16} aria-hidden="true" />
        {mais && rotuloVisivel("Menos")}
      </button>
    </nav>
  );
}

/** Lente "Ver como cargo" + legenda sob demanda, no canto superior direito do canvas. */
export function Ferramentas({ cliente, cenario, temProposto, conectando, onConectar }: {
  cliente: Cliente;
  cenario: Cenario;
  temProposto: boolean;
  conectando: boolean;
  onConectar: () => void;
}) {
  const lente = usePreferencias((s) => s.lenteCargoId);
  const definirLente = usePreferencias((s) => s.definirLente);
  const [legenda, setLegenda] = useState(false);
  const cargoLente = cliente.cargos.find((c) => c.id === lente) ?? null;
  const resumo = cargoLente ? resumoLente(cenario, cargoLente.id, cliente) : null;

  // v0.7.0 — Celular: lente e legenda recolhidas num ícone (o olho fica azul com lente ativa).
  const [ferramentas, setFerramentas] = useState(false);

  return (
    <div data-testid="ferramentas-canvas" className="flex flex-col items-end gap-1.5 text-xs">
      <div className="flex flex-wrap justify-end gap-1">
        <button
          type="button"
          onClick={onConectar}
          aria-pressed={conectando}
          aria-keyshortcuts="C"
          title="Conectar (C) · Esc cancela"
          className={`flex items-center gap-1.5 rounded-lg border px-2 font-medium shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${conectando ? "border-blue-400 bg-blue-100 text-blue-800" : "bg-white/95 text-gray-700 hover:bg-gray-100"}`}
        >
          <Link2 size={16} aria-hidden="true" />
          Conectar
        </button>
        <button
          onClick={() => setFerramentas((v) => !v)}
          aria-expanded={ferramentas}
          aria-label="Lente e legenda"
          title="Ver como cargo e legenda"
          className={`hidden items-center justify-center rounded-lg border bg-white/95 shadow-sm max-sm:flex ${lente || ferramentas ? "border-blue-300 text-blue-700" : "text-gray-600"}`}
        >
          <Eye size={18} aria-hidden="true" />
        </button>
        <div className={`flex items-center gap-1 rounded-lg border bg-white/95 p-1 shadow-sm ${ferramentas ? "" : "max-sm:hidden"}`}>
          <label className="flex items-center gap-1 pl-1 text-gray-600">
            <span className="whitespace-nowrap max-sm:sr-only">Ver como cargo</span>
            <select
              aria-label="Ver como cargo"
              value={lente ?? ""}
              onChange={(e) => definirLente(e.target.value || null)}
              className={`max-w-[11rem] rounded-md border px-1 py-0.5 text-xs ${lente ? "border-blue-400 bg-blue-50 text-blue-800" : "bg-white"}`}
            >
              <option value="">Todos</option>
              {cliente.cargos.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          {lente && (
            <button
              onClick={() => definirLente(null)}
              aria-label="Limpar lente de cargo"
              title="Limpar lente (voltar ao normal)"
              className="rounded-md p-0.5 text-gray-600 hover:bg-gray-100 hover:text-gray-900"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
          <button
            onClick={() => setLegenda((v) => !v)}
            aria-expanded={legenda}
            aria-label="Legenda"
            title="Legenda das cores, ícones e marcas dos cartões"
            className={`rounded-md p-1 ${legenda ? "bg-blue-50 text-blue-700" : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"}`}
          >
            <Info size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
      {resumo && cargoLente && (
        <p className="rounded-md border border-blue-200 bg-white/95 px-2 py-1 text-blue-900 shadow-sm max-sm:max-w-[15rem]" data-testid="resumo-lente">
          {cargoLente.nome}: {plural(resumo.atividades, "atividade", "atividades")}
          {resumo.emSubprocessos > 0 && ` (${resumo.emSubprocessos} em subprocessos)`} · {formatarHoras(resumo.horasMes)}/mês ·{" "}
          {formatarBRL(resumo.mensal, "mês")}
          {resumo.incompletas > 0 && (
            <span className="ml-1 text-amber-700" title="Há atividades deste cargo sem dados de custo: valor subestimado">
              ⚠ {plural(resumo.incompletas, "incompleta", "incompletas")}
            </span>
          )}
        </p>
      )}
      {legenda && <Legenda temProposto={temProposto} />}
    </div>
  );
}

/** Bloco 2 — Marca da legenda dos pontos (mesma forma/cor do card). */
function MarcaPonto({ m }: { m: MarcaVisivel }) {
  const info = LEGENDA_PONTOS[m];
  if (info.forma === "raio") return <Zap size={12} aria-hidden="true" style={{ color: info.cor }} />;
  if (info.forma === "brilho") return <Sparkles size={12} aria-hidden="true" style={{ color: info.cor }} />;
  return <span aria-hidden="true" className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: info.cor }} />;
}

/**
 * Bloco 2 — Legenda dos pontos coloridos sempre visível no desenho (canto inferior esquerdo):
 * só as marcas que aparecem nos cards abertos; some quando não há nenhuma. A legenda completa fica no ⓘ.
 */
export function LegendaPontos({ marcas, cliente, cenario, temHandoff = false }: { marcas: MarcaVisivel[]; cliente?: Cliente; cenario?: Cenario; temHandoff?: boolean }) {
  const cargos = cliente?.cargos.filter((c) => cenario?.nodes.some((n) => ehAtividade(n) && n.data.cargoId === c.id && !(n.data.modo === "automatica" && !n.data.tempoMinutos))) ?? [];
  if (!marcas.length && !cargos.length && !temHandoff) return null;
  return (
    <ul
      aria-label="Legenda dos pontos dos cartões"
      data-testid="legenda-pontos"
      className="nowheel flex max-w-[min(40rem,calc(100vw-22rem))] flex-wrap items-center gap-x-3 gap-y-1 rounded-md border bg-white/95 px-2 py-1 text-micro text-gray-600 shadow-sm"
    >
      {temHandoff && <li className="flex items-center gap-1"><span aria-hidden="true" style={{ color: COR_HANDOFF }}>{ICONE_HANDOFF}</span> Passagem entre cargos</li>}
      {cargos.length > 0 && <li><details><summary className="cursor-pointer">Responsáveis</summary><ul className="max-h-40 space-y-1 overflow-y-auto py-1">{cargos.map((c) => {
        const selo = identidadeCargo(c.id, cliente!.cargos);
        return <li key={c.id} className="flex items-center gap-1"><span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md px-0.5 text-micro font-semibold text-gray-700" style={{ backgroundColor: selo.cor }}>{selo.iniciais}</span>{c.nome}</li>;
      })}</ul></details></li>}
      {marcas.map((m) => (
        <li key={m} className="flex items-center gap-1 whitespace-nowrap" data-marca={m}>
          <MarcaPonto m={m} />
          {LEGENDA_PONTOS[m].rotulo}
        </li>
      ))}
    </ul>
  );
}

function Legenda({ temProposto }: { temProposto: boolean }) {
  // Bloco 2 — os pontos de comparação aparecem sempre na legenda; sem Proposto, com a nota de quando surgem.
  const marcas = ["so-atual", "so-proposto", "alterada"] as const;
  return (
    <div role="region" aria-label="Legenda do desenho" className="nowheel pointer-events-auto max-h-[50dvh] w-60 overflow-y-auto rounded-lg border bg-white p-2.5 text-gray-600 shadow-lg">
      <p className="mb-1 font-medium text-gray-800">Modo (cor da borda e do fundo do cartão)</p>
      <ul className="grid grid-cols-2 gap-1">
        {ORDEM_MODOS.map((m) => (
          <li key={m} className="flex items-center gap-1" title={INFO_MODO[m].descricao}>
            <span className="inline-block h-2.5 w-2.5 rounded-md" style={{ background: INFO_MODO[m].cor }} />
            <IconeModo modo={m} tamanho={12} />
            {INFO_MODO[m].rotulo}
          </li>
        ))}
      </ul>
      <details className="mt-2">
        <summary className="cursor-pointer font-medium text-gray-800">Tipo da atividade</summary>
        <ul className="mt-1 grid grid-cols-2 gap-1">
          {ORDEM_TIPOS_ATIVIDADE.map((tipo) => (
            <li key={tipo} className="flex items-center gap-1" title={INFO_TIPO_ATIVIDADE[tipo].descricao}>
              <IconeTipoAtividade tipo={tipo} tamanho={12} decorativo />
              {INFO_TIPO_ATIVIDADE[tipo].rotulo}
            </li>
          ))}
        </ul>
        <p className="mt-1 text-micro">Um ícone mais claro indica um tipo sugerido.</p>
      </details>
      <p className="mb-1 mt-2 font-medium text-gray-800">Pontos e marcas{!temProposto && <span className="font-normal text-gray-500"> · pontos de cor aparecem ao criar o Proposto</span>}</p>
      <ul className="space-y-1">
        {marcas.map((k) => (
          <li key={k} className="flex items-center gap-1.5" title={INFO_MARCA[k].descricao}>
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: INFO_MARCA[k].cor }} />
            {INFO_MARCA[k].rotulo} — {INFO_MARCA[k].descricao}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <Zap size={12} aria-hidden="true" style={{ color: INFO_MARCA.oportunidade.cor }} />
          {INFO_MARCA.oportunidade.rotulo} — {INFO_MARCA.oportunidade.descricao}
        </li>
      </ul>
      {/* A7 — alinhada ao card (A4): valor = custo direto; ponto âmbar = falta dado; conexões (A5). */}
      <p className="mb-1 mt-2 font-medium text-gray-800">{ROTULO_CUSTO_CARD} (valor no cartão)</p>
      <ul className="space-y-1">
        <li title={REGRA_CUSTO_CARD}>Pessoas + uso de sistemas, por mês. Equipamentos e mensalidades contam 1× no fluxo.</li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-400" /> Falta dado de custo
        </li>
      </ul>
      <p className="mb-1 mt-2 font-medium text-gray-800">Conexões</p>
      <ul className="space-y-1">
        <li className="flex items-center gap-1.5">
          <svg width="22" height="8" aria-hidden="true"><line x1="0" y1="4" x2="16" y2="4" stroke="#64748b" strokeWidth="1.75" /><path d="M15 0 L22 4 L15 8 Z" fill="#64748b" /></svg>
          Seta: direção do fluxo
        </li>
        <li className="flex items-center gap-1.5">
          <svg width="22" height="8" aria-hidden="true"><line x1="0" y1="4" x2="16" y2="4" stroke="#64748b" strokeWidth="1.75" strokeDasharray="4 3" /><path d="M15 0 L22 4 L15 8 Z" fill="#64748b" /></svg>
          Tracejado: retorno (volta a uma atividade)
        </li>
        <li className="flex items-center gap-1.5"><kbd className="rounded-md border bg-gray-50 px-1">C</kbd> conecta por dois cliques</li>
      </ul>
    </div>
  );
}

const CHAVE_DICA = "opsbp:dica-pan:v1";
const TEXTO_DICA = "Espaço + arrastar para mover · roda: zoom · touchpad: dois dedos movem · duplo clique: renomear atividade";

/**
 * Dica de navegação no rodapé do canvas. A7 — aberta só no primeiro uso; depois de fechada
 * vira um botão "?" discreto que mostra o mesmo texto.
 */
export function DicaNavegacao() {
  const [estado, setEstado] = useState<"carregando" | "aberta" | "fechada">("carregando");
  const [primeira, setPrimeira] = useState(false);
  useEffect(() => {
    let visto = false;
    try { visto = localStorage.getItem(CHAVE_DICA) === "visto"; } catch {}
    setPrimeira(!visto);
    setEstado(visto ? "fechada" : "aberta");
  }, []);
  const fechar = () => {
    try { localStorage.setItem(CHAVE_DICA, "visto"); } catch {}
    setPrimeira(false);
    setEstado("fechada");
  };
  if (estado === "carregando") return null;
  if (estado === "fechada")
    return (
      <button
        type="button"
        onClick={() => setEstado("aberta")}
        aria-label="Ajuda de navegação"
        title="Ajuda de navegação"
        className="flex h-6 w-6 items-center justify-center rounded-full border bg-white/90 text-gray-500 shadow-sm hover:text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <HelpCircle size={14} aria-hidden="true" />
      </button>
    );
  return (
    <p data-testid="dica-pan" className="flex select-none items-center gap-1.5 rounded-md bg-white/90 py-0.5 pl-2 pr-0.5 text-micro text-gray-500 shadow-sm">
      {TEXTO_DICA}
      <button
        type="button"
        onClick={fechar}
        aria-label={primeira ? "Entendi, ocultar dica" : "Ocultar dica"}
        title="Ocultar (fica no botão ?)"
        className="rounded-md p-0.5 hover:bg-gray-100 hover:text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <X size={12} aria-hidden="true" />
      </button>
    </p>
  );
}
