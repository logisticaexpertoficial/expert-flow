"use client";

import { MAX_NOME } from "@/lib/limitesEntrada";
import { focoComRecuo as foco } from "@/lib/foco";

import { useState } from "react";
import { AlertTriangle, Check, ChevronDown, Copy, ListPlus, Pencil, Trash2, X } from "lucide-react";
import { plural, formatarBRL, formatarHoras, formatarNumero } from "@/lib/formato";
import {
  custoRecurso,
  MAX_NOME_TIPO,
  MAX_TIPO_PERSONALIZADO,
  nomeTipo,
  possivelDuplicidadeSistema,
  rotuloTipoRecurso,
  TIPO_OUTRO,
  type CustoRecurso,
} from "@/lib/recursos";
import type { ModoCustoRecurso, Recurso, Sistema, TipoRecursoItem } from "@/lib/tipos";
import { MAXIMO } from "@/lib/limitesNumericos";
import CampoNumero from "./CampoNumero";

const secundario = `inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 ${foco}`;
const campo = `w-full rounded-md border border-gray-200 bg-white px-2 py-1 text-sm ${foco}`;
const rotulo = "mb-1 block text-xs text-gray-500";

/** R$/h com centavos (ex.: R$ 36,93/h). */
const porHora = (v: number) => `${formatarBRL(v, "h")}`;

/** "2 un. × 150 h × R$ 36,93/h" — a conta do item, legível sem abrir. */
function conta(c: CustoRecurso): string {
  const h = c.horasPrevistas > 0 ? formatarHoras(c.horasPrevistas) : "— h";
  const ch = c.custoHora.valor === null ? "R$ —/h" : porHora(c.custoHora.valor);
  return `${formatarNumero(c.quantidade)} un. × ${h} × ${ch}`;
}
export type AcoesTipos = {
  /** Cria o tipo (ou devolve o já existente com o mesmo nome). */
  criar: (nome: string) => { id: string; existente: boolean } | { erro: string };
  /** Renomeia; devolve a mensagem de erro ou null. */
  renomear: (id: string, nome: string) => string | null;
  excluir: (t: TipoRecursoItem) => Promise<void>;
};

const NOVO_TIPO = "__novo-tipo__";

type PropsItem = {
  r: Recurso;
  usoTotal: number;
  usoTitulo: string;
  sistemas: Sistema[];
  tipos: TipoRecursoItem[];
  usoTipos: Map<string, number>;
  acoesTipos: AcoesTipos;
  aberto: boolean;
  onAbrir: (aberto: boolean) => void;
  onAlterar: (p: Partial<Recurso>) => void;
  onDuplicar: () => void;
  onRemover: () => void;
};

export function ItemRecurso({ r, usoTotal, usoTitulo, sistemas, tipos, usoTipos, acoesTipos, aberto, onAbrir, onAlterar, onDuplicar, onRemover }: PropsItem) {
  const c = custoRecurso(r);
  const dup = c.mensal > 0 ? possivelDuplicidadeSistema(r, sistemas) : null;
  const idEditor = `editor-${r.id}`;
  const pendente = c.estado !== "completo";
  // v0.5.8: ao escolher "Outro" no select, o foco vai direto para o campo do tipo personalizado.
  const [focarTipo, setFocarTipo] = useState(false);
  // v0.5.9: "+ Novo tipo…" no select abre um campo inline; "Editar lista" abre o gerenciador no editor.
  const [criandoTipo, setCriandoTipo] = useState(false);
  const [gerenciando, setGerenciando] = useState(false);
  const [erroOutro, setErroOutro] = useState<string | null>(null);
  const nomeOutro = nomeTipo(tipos, TIPO_OUTRO);
  const tipoConhecido = tipos.some((t) => t.id === r.tipo);
  const rotuloTipo = rotuloTipoRecurso(r, tipos);

  /** "Salvar na lista": o texto de Outro vira um tipo do catálogo (ou reaproveita um igual). */
  const promoverOutro = () => {
    const texto = (r.tipoPersonalizado ?? "").trim();
    if (!texto) return;
    const res = acoesTipos.criar(texto);
    if ("erro" in res) return setErroOutro(res.erro);
    setErroOutro(null);
    onAlterar({ tipo: res.id, tipoPersonalizado: undefined });
  };

  /** Troca o modo sem perder o valor: o R$/h vira base do outro modo quando ele está vazio. */
  const trocarModo = (modo: ModoCustoRecurso) => {
    if (modo === r.modoCusto) return;
    const ref = r.horasReferencia && r.horasReferencia > 0 ? r.horasReferencia : null;
    if (modo === "hora") onAlterar({ modoCusto: "hora", ...(r.custoHora === null && c.custoHora.valor !== null ? { custoHora: Math.round(c.custoHora.valor * 100) / 100 } : {}) });
    else onAlterar({ modoCusto: "mensal", ...(r.custoMensal === null && r.custoHora !== null && ref ? { custoMensal: Math.round(r.custoHora * ref * 100) / 100 } : {}) });
  };

  return (
    <li data-testid="item-recurso" className={`group rounded-lg border bg-white ${aberto ? "border-blue-200 shadow-sm" : "border-gray-200 hover:border-blue-200"}`}>
      <div className="flex items-center gap-1 pr-1.5">
      <button
        type="button"
        onClick={() => onAbrir(!aberto)}
        aria-expanded={aberto}
        aria-controls={idEditor}
        aria-label={`${aberto ? "Fechar" : "Editar"} ${r.nome}`}
        title={aberto ? "Fechar o editor" : "Editar quantidade, horas e custo"}
        className={`flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left max-sm:flex-wrap max-sm:gap-y-1.5 hover:bg-gray-50 ${foco}`}
      >
        <span className="min-w-0 flex-1 max-sm:basis-full">
          {/* Reteste de 23/12: com o editor aberto a coluna estreita partia "Empilhadeir a". Nome e tipo ficam em
              linhas próprias e nunca partem palavra: o que não cabe vira "…", com o texto inteiro na dica. */}
          <span className="block min-w-0 truncate text-sm font-semibold text-gray-900" title={r.nome || "Sem nome"}>
            {r.nome || "Sem nome"}
          </span>
          <span data-testid="tipo-recurso-linha" className="block min-w-0 truncate text-xs font-normal text-gray-500" title={rotuloTipo}>{rotuloTipo}</span>
          <span data-testid="conta-recurso" className={`block min-w-0 break-words [hyphens:none] text-xs tabular-nums ${pendente ? "text-amber-700" : "text-gray-500"}`}>
            {pendente ? c.texto : conta(c)}
            {!pendente && c.custoHora.origem === "derivado" && <span className="text-gray-500"> · derivado</span>}
          </span>
        </span>
        <span className="shrink-0 text-right tabular-nums max-sm:flex max-sm:items-baseline">
          <span data-testid="custo-recurso" className="block text-sm font-semibold text-gray-900">{formatarBRL(c.mensal)}</span>
          <span className="block text-micro text-gray-500">/mês</span>
        </span>
        {/* Affordance explícita (v0.5.7): "Editar" visível, não só um chevron. */}
        <span
          data-testid="pilula-editar"
          aria-hidden="true"
          className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${aberto ? "bg-gray-100 text-gray-600" : "bg-blue-50 text-blue-700 group-hover:bg-blue-100"}`}
        >
          {aberto ? <ChevronDown size={13} className="rotate-180" /> : <Pencil size={13} />}
          {aberto ? "Fechar" : "Editar"}
        </span>
      </button>
      <button type="button" onClick={onDuplicar} aria-label={`Duplicar equipamento ${r.nome}`} title="Duplicar equipamento" className={`shrink-0 rounded-md p-1.5 text-gray-600 hover:bg-gray-100 hover:text-gray-900 ${foco}`}><Copy size={15} aria-hidden="true" /></button>
      <button type="button" onClick={onRemover} aria-label={`Excluir equipamento ${r.nome}`} title="Excluir equipamento" className={`shrink-0 rounded-md p-1.5 text-gray-600 hover:bg-red-50 hover:text-red-600 ${foco}`}><Trash2 size={15} aria-hidden="true" /></button>
      </div>

      {aberto && (
        <div id={idEditor} data-testid="editor-recurso" className="space-y-3 border-t border-gray-100 px-3 pb-3 pt-3">
          <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-x-3 gap-y-2">
            <div className="col-span-2 min-w-0">
              <label htmlFor={`nome-${r.id}`} className={rotulo}>Nome</label>
              <input autoComplete="off" maxLength={MAX_NOME} id={`nome-${r.id}`} aria-label="Nome do equipamento" value={r.nome}
                onChange={(e) => onAlterar({ nome: e.target.value })}
                className={`${campo} font-semibold text-gray-900`} />
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor={`tipo-${r.id}`} className={rotulo}>Tipo</label>
                <button
                  type="button"
                  data-testid="abrir-gerenciar-tipos"
                  aria-expanded={gerenciando}
                  aria-label="Editar lista de tipos"
                  title="Adicionar, renomear ou excluir tipos (vale para todos os equipamentos deste cliente)"
                  onClick={() => setGerenciando((g) => !g)}
                  className={`mb-1 rounded-md text-micro font-medium text-blue-600 hover:underline ${foco}`}
                >
                  {gerenciando ? "Fechar lista" : "Editar lista"}
                </button>
              </div>
              <select id={`tipo-${r.id}`} aria-label="Tipo do equipamento" value={criandoTipo ? NOVO_TIPO : r.tipo}
                onChange={(e) => {
                  const tipo = e.target.value;
                  if (tipo === NOVO_TIPO) {
                    setCriandoTipo(true);
                    return;
                  }
                  setCriandoTipo(false);
                  setFocarTipo(tipo === TIPO_OUTRO);
                  onAlterar({ tipo });
                }} className={campo}>
                {tipos.map((t) => <option key={t.id} value={t.id}>{t.id === TIPO_OUTRO ? `${t.nome} (descrever)` : t.nome}</option>)}
                {!tipoConhecido && <option value={r.tipo}>{rotuloTipo}</option>}
                <option disabled>──────────</option>
                <option value={NOVO_TIPO}>+ Novo tipo…</option>
              </select>
            </div>
            <div>
              <span className={rotulo}>Quantidade</span>
              <CampoNumero maximo={MAXIMO.quantidade} valor={r.quantidade} onChange={(n) => onAlterar({ quantidade: n ?? 0 })} ariaLabel="Quantidade" className={`text-sm tabular-nums ${foco}`} />
            </div>
            {criandoTipo && (
              <NovoTipo
                className="col-span-2"
                onCancelar={() => setCriandoTipo(false)}
                onCriar={(nome) => {
                  const res = acoesTipos.criar(nome);
                  if ("erro" in res) return res.erro;
                  setCriandoTipo(false);
                  onAlterar({ tipo: res.id });
                  return null;
                }}
              />
            )}
            {gerenciando && (
              <div className="col-span-2">
                <GerenciarTipos tipos={tipos} usoTipos={usoTipos} acoes={acoesTipos} onFechar={() => setGerenciando(false)} />
              </div>
            )}
            {/* v0.5.8: "Outro" não é beco sem saída — o usuário escreve o tipo real (ex.: "Reach truck"). */}
            {r.tipo === TIPO_OUTRO && !criandoTipo && (
              <div className="col-span-2 min-w-0">
                <label htmlFor={`tipo-outro-${r.id}`} className={rotulo}>Qual tipo?</label>
                <input autoComplete="off"
                  id={`tipo-outro-${r.id}`}
                  data-testid="tipo-personalizado"
                  aria-label="Tipo personalizado do equipamento"
                  value={r.tipoPersonalizado ?? ""}
                  maxLength={MAX_TIPO_PERSONALIZADO}
                  autoFocus={focarTipo}
                  placeholder="Ex.: Reach truck, empilhadeira a gás, AGV"
                  onChange={(e) => {
                    setErroOutro(null);
                    onAlterar({ tipoPersonalizado: e.target.value });
                  }}
                  className={campo}
                />
                {!(r.tipoPersonalizado ?? "").trim() ? (
                  <p className="mt-1 text-micro text-gray-500">Opcional — sem descrição, aparece como “{nomeOutro}”.</p>
                ) : (
                  <button type="button" data-testid="salvar-tipo-na-lista" onClick={promoverOutro}
                    title="Vira uma opção da lista de tipos, disponível para todos os equipamentos deste cliente"
                    className={`mt-1 inline-flex items-center gap-1 rounded-md text-micro font-medium text-blue-600 hover:underline ${foco}`}>
                    <ListPlus size={12} aria-hidden="true" />Salvar “{(r.tipoPersonalizado ?? "").trim()}” na lista de tipos
                  </button>
                )}
                {erroOutro && <p role="alert" className="mt-1 text-micro text-red-700">{erroOutro}</p>}
              </div>
            )}
          </div>

          {/* Uso previsto: quanto o equipamento trabalha no cenário (entra na conta). */}
          <fieldset className="rounded-md border border-gray-200 p-2.5">
            <legend className="px-1 text-xs font-medium text-gray-700">Uso previsto</legend>
            <div className="flex items-end gap-3">
              <div className="w-28 shrink-0">
                <span className={rotulo}>Horas previstas</span>
                <CampoNumero maximo={MAXIMO.horasPorMes} valor={r.horasPrevistas} permiteVazio placeholder="—" onChange={(n) => onAlterar({ horasPrevistas: n })} ariaLabel="Horas previstas por unidade (h/mês)" className={`text-sm tabular-nums ${foco}`} />
              </div>
              <p className="pb-1.5 text-xs text-gray-500">h/mês por unidade, neste período de análise</p>
            </div>
          </fieldset>

          {/* Custo por hora: direto ou derivado do custo mensal ÷ horas de referência. */}
          <fieldset className="rounded-md border border-gray-200 p-2.5">
            <legend className="px-1 text-xs font-medium text-gray-700">Custo por hora</legend>
            <div role="radiogroup" aria-label="Como informar o custo" className="mb-2.5 inline-flex rounded-md bg-gray-100 p-0.5 text-xs">
              {([["hora", "R$ por hora"], ["mensal", "Avançado: mensal ÷ horas"]] as const).map(([m, txt]) => (
                <button key={m} type="button" role="radio" aria-checked={r.modoCusto === m} onClick={() => trocarModo(m)}
                  className={`rounded-md px-2.5 py-1 font-medium ${r.modoCusto === m ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"} ${foco}`}>
                  {txt}
                </button>
              ))}
            </div>
            {r.modoCusto === "hora" ? (
              <div className="flex items-end gap-3">
                <div className="w-28 shrink-0">
                  <span className={rotulo}>R$/hora</span>
                  <CampoNumero maximo={MAXIMO.custoHora} valor={r.custoHora} permiteVazio placeholder="—" onChange={(n) => onAlterar({ custoHora: n })} ariaLabel="Custo por hora (R$)" moeda className={`text-sm tabular-nums ${foco}`} />
                </div>
                <p className="pb-1.5 text-xs text-gray-500">por unidade (locação, energia, manutenção)</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2">
                  <div className="min-w-0">
                    <span className={rotulo}>R$/mês · un.</span>
                    <CampoNumero maximo={MAXIMO.reaisPorMes} valor={r.custoMensal} permiteVazio placeholder="—" onChange={(n) => onAlterar({ custoMensal: n })} ariaLabel="Custo mensal por unidade (R$)" moeda className={`text-sm tabular-nums ${foco}`} />
                  </div>
                  <span className="pb-1.5 text-sm text-gray-500" aria-hidden="true">÷</span>
                  <div className="min-w-0">
                    <span className={rotulo} title="Horas por mês que o custo mensal remunera (ex.: 1 turno = 176 h). Não é o uso previsto.">Horas de referência</span>
                    <CampoNumero maximo={MAXIMO.horasPorMes} valor={r.horasReferencia} permiteVazio placeholder="176" onChange={(n) => onAlterar({ horasReferencia: n })} ariaLabel="Horas de referência (h/mês)" className={`text-sm tabular-nums ${foco}`} />
                  </div>
                </div>
                <p className="mt-1.5 text-xs text-gray-500">
                  Referência = horas que o custo mensal cobre (1 turno ≈ 176 h). Não é o uso previsto.
                </p>
                {c.custoHora.problema === "referencia-invalida" ? (
                  <p role="alert" data-testid="aviso-referencia" className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700">
                    <AlertTriangle size={13} aria-hidden="true" className="mt-0.5 shrink-0" />Informe horas de referência maiores que zero: sem elas o R$/h não é calculado e o custo fica em R$ 0.
                  </p>
                ) : (
                  c.custoHora.valor !== null && (
                    <p data-testid="custo-hora-derivado" className="mt-1.5 text-xs text-gray-700 tabular-nums">
                      = <strong>{porHora(c.custoHora.valor)}</strong> <span className="text-gray-500">(derivado)</span>
                      {c.utilizacao !== null && (
                        <span className={c.utilizacao > 1 ? "text-amber-700" : "text-gray-500"}>
                          {" "}· uso previsto = {formatarNumero(c.utilizacao * 100)}% da referência{c.utilizacao > 1 ? " (acima: confira se o mensal cobre esse uso)" : ""}
                        </span>
                      )}
                    </p>
                  )
                )}
              </>
            )}
          </fieldset>

          <div data-testid="formula-recurso" className="rounded-md bg-gray-50 px-2.5 py-2 text-xs tabular-nums text-gray-600">
            {c.estado === "completo" ? (
              <>
                {conta(c)} = <strong className="text-gray-900">{formatarBRL(c.mensal, "mês")}</strong>
                <span className="text-gray-500"> · {formatarBRL(c.anual, "ano")}</span>
              </>
            ) : (
              <span className="text-amber-700">{c.texto}: custo estimado R$ 0 até completar.</span>
            )}
          </div>

          {dup && (
            <p data-testid="aviso-duplicidade" className="flex items-start gap-1.5 text-xs text-amber-700">
              <AlertTriangle size={13} aria-hidden="true" className="mt-0.5 shrink-0" />
              Parece o mesmo item do sistema “{dup.nome}”. Se a locação já está na mensalidade dele, deixe o custo deste equipamento vazio para não contar duas vezes.
            </p>
          )}

          <div>
            <label htmlFor={`notas-${r.id}`} className="sr-only">Notas</label>
            <input autoComplete="off" maxLength={10_000} id={`notas-${r.id}`} aria-label="Notas do equipamento" value={r.notas} placeholder="Notas (opcional)"
              onChange={(e) => onAlterar({ notas: e.target.value })} className={`${campo} text-gray-700`} />
          </div>

          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-gray-500" title={usoTitulo}>Usado em {plural(usoTotal, "atividade", "atividades")}</p>
            <button type="button" onClick={() => onAbrir(false)} title="Alterações já estão salvas" className={secundario}><Check size={14} aria-hidden="true" />Concluir</button>
          </div>
        </div>
      )}
    </li>
  );
}

/** Campo inline para criar um tipo (Enter cria, Esc cancela). Erro suave: vazio ou repetido. */
function NovoTipo({ onCriar, onCancelar, className = "", autoFocus = true }: {
  onCriar: (nome: string) => string | null;
  onCancelar?: () => void;
  className?: string;
  autoFocus?: boolean;
}) {
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const criar = () => {
    const e = onCriar(nome);
    setErro(e);
    if (!e) setNome("");
  };
  return (
    <div className={`min-w-0 ${className}`} data-testid="novo-tipo">
      <div className="flex items-center gap-1.5">
        <input autoComplete="off"
          aria-label="Nome do novo tipo"
          data-esc-local=""
          value={nome}
          maxLength={MAX_NOME_TIPO}
          autoFocus={autoFocus}
          placeholder="Novo tipo (ex.: Reach truck, AGV, Sorter)"
          onChange={(e) => {
            setNome(e.target.value);
            setErro(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              criar();
            } else if (e.key === "Escape" && onCancelar) {
              e.preventDefault();
              e.stopPropagation();
              onCancelar();
            }
          }}
          className={campo}
        />
        <button type="button" onClick={criar} disabled={!nome.trim()} className={`shrink-0 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40 ${foco}`}>
          Adicionar
        </button>
        {onCancelar && (
          <button type="button" onClick={onCancelar} aria-label="Cancelar novo tipo" className={`shrink-0 rounded-md p-1 text-gray-600 hover:bg-gray-100 hover:text-gray-700 ${foco}`}>
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>
      {erro && <p role="alert" className="mt-1 text-micro text-red-700">{erro}</p>}
    </div>
  );
}

/** Uma linha do catálogo: nome editável no lugar (salva ao sair do campo ou com Enter; Esc desfaz). */
function LinhaTipo({ t, uso, onRenomear, onExcluir }: {
  t: TipoRecursoItem;
  uso: number;
  onRenomear: (nome: string) => string | null;
  onExcluir: () => void;
}) {
  const [nome, setNome] = useState(t.nome);
  const [erro, setErro] = useState<string | null>(null);
  const salvar = () => {
    if (nome.trim() === t.nome) {
      setNome(t.nome);
      return setErro(null);
    }
    const e = onRenomear(nome);
    setErro(e);
  };
  const outro = t.id === TIPO_OUTRO;
  return (
    <li data-testid="linha-tipo" className="py-1">
      <div className="flex items-center gap-1.5">
        <input autoComplete="off"
          aria-label={`Nome do tipo ${t.nome}`}
          data-esc-local=""
          value={nome}
          maxLength={MAX_NOME_TIPO}
          onChange={(e) => {
            setNome(e.target.value);
            setErro(null);
          }}
          onBlur={salvar}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              salvar();
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setNome(t.nome);
              setErro(null);
            }
          }}
          className={`${campo} ${erro ? "border-red-300" : ""}`}
        />
        <span className="w-16 shrink-0 text-right text-micro tabular-nums text-gray-500" title="Equipamentos deste cliente com este tipo">
          {uso > 0 ? `${uso} em uso` : outro ? "coringa" : ""}
        </span>
        {outro ? (
          <span className="w-7 shrink-0" aria-hidden="true" />
        ) : (
          <button type="button" onClick={onExcluir} aria-label={`Excluir tipo ${t.nome}`}
            title={uso > 0 ? "Os equipamentos com este tipo passam para Outro, com este nome na descrição" : "Excluir tipo"}
            className={`w-7 shrink-0 rounded-md p-1.5 text-gray-600 hover:bg-red-50 hover:text-red-600 ${foco}`}>
            <Trash2 size={14} aria-hidden="true" />
          </button>
        )}
      </div>
      {erro && <p role="alert" className="mt-1 text-micro text-red-700">{erro}</p>}
    </li>
  );
}

/** Gerenciador do catálogo de tipos, inline no editor (sem tela extra). Vale para o cliente inteiro. */
function GerenciarTipos({ tipos, usoTipos, acoes, onFechar }: {
  tipos: TipoRecursoItem[];
  usoTipos: Map<string, number>;
  acoes: AcoesTipos;
  onFechar: () => void;
}) {
  return (
    <div data-testid="gerenciar-tipos" role="group" aria-label="Lista de tipos de equipamento" className="rounded-md border border-blue-100 bg-blue-50/40 p-2.5">
      <div className="mb-1 flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-gray-800">Tipos de equipamento</p>
          <p className="text-micro text-gray-500">Renomeie no próprio campo. Vale para todos os equipamentos deste cliente.</p>
        </div>
        <button type="button" onClick={onFechar} className={secundario}><Check size={13} aria-hidden="true" />Pronto</button>
      </div>
      <ul className="divide-y divide-blue-100/70">
        {tipos.map((t) => (
          <LinhaTipo
            key={`${t.id}:${t.nome}`}
            t={t}
            uso={usoTipos.get(t.id) ?? 0}
            onRenomear={(nome) => acoes.renomear(t.id, nome)}
            onExcluir={() => void acoes.excluir(t)}
          />
        ))}
      </ul>
      <div className="mt-2">
        <NovoTipo autoFocus={false} onCriar={(nome) => {
          const res = acoes.criar(nome);
          if ("erro" in res) return res.erro;
          return res.existente ? `Já existe o tipo “${tipos.find((t) => t.id === res.id)?.nome ?? nome.trim()}”.` : null;
        }} />
      </div>
    </div>
  );
}
