"use client";

import { foco } from "@/lib/foco";
import { useEffect, useRef, useState } from "react";
import { Check, Star } from "lucide-react";
import { custoEtapa, situacaoCusto } from "@/lib/custos";
import { formatarBRL } from "@/lib/formato";
import { ehCelular, usePreferencias } from "@/lib/preferencias";
import { useReactFlow } from "reactflow";
import { atribuirRaias } from "@/lib/raias";
import {
  alternarEixoRapido,
  alternarPeloSelect,
  legendaQuadrado,
  NOME_EIXO_RAPIDO,
  alternarPessoaRapido,
  DICA_PICKER_RAPIDO,
  papelRapido,
  tornarResponsavelRapido,
  ROTULO_QUADRADO_MODO,
  quadradosRapidos,
  taxaExibida,
  type EixoRapido,
  type PickerRapido,
} from "@/lib/edicaoRapida";
import { INFO_MODO, ORDEM_MODOS } from "@/lib/modos";
import { useBlueprint } from "@/lib/store";
import type { Cliente, EtapaData } from "@/lib/tipos";
import { ICONE_CADASTRO } from "./AtalhosCadastro";
import { MAXIMO } from "@/lib/limitesNumericos";
import CampoNumero from "./CampoNumero";
import IconeModo from "./IconeModo";

/**
 * Edição rápida no card (duplo clique).
 * v0.5.12: tempo + frequência e quatro quadrados Gente | Recursos | Sistemas | Modo (linguagem da Composição).
 * v0.5.13: a face do quadrado mostra só ícone + nº + nome do eixo ("Modo" no 4º); itens e modo por extenso só no picker.
 * Clicar num quadrado seleciona e abre o picker compacto; 2º clique fecha. R$/h só leitura (Gente).
 * O modo de execução segue também no painel da atividade.
 * Grava no store (e daí no IndexedDB) exatamente como o painel da atividade.
 */
export default function EdicaoRapida({ id, data, cliente }: { id: string; data: EtapaData; cliente: Cliente }) {
  const atualizarCenario = useBlueprint((s) => s.atualizarCenarioAberto);
  const selecionar = useBlueprint((s) => s.selecionar);
  const editar = usePreferencias((s) => s.editar);
  const raiz = useRef<HTMLDivElement>(null);
  const [eixo, setEixo] = useState<PickerRapido | null>(null);
  const custo = custoEtapa({ id, position: { x: 0, y: 0 }, data }, cliente);
  const situacao = situacaoCusto(custo);
  const quadrados = quadradosRapidos(data, cliente);
  const taxa = taxaExibida(data, cliente.cargos);

  const rf = useReactFlow();
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    if (!ehCelular()) {
      el.querySelector<HTMLInputElement>("input")?.focus();
      return;
    }
    // v0.6.1 — Celular: sem teclado virtual de cara (foco no próprio popover, Esc continua valendo)
    // e o desenho se move/aproxima para o popover caber inteiro na tela com toques confortáveis.
    el.focus({ preventScroll: true });
    const quadro = requestAnimationFrame(() => {
      const pane = el.closest(".react-flow")?.getBoundingClientRect();
      if (!pane) return;
      const r = el.getBoundingClientRect();
      const v = rf.getViewport();
      const larguraFlow = r.width / v.zoom;
      const zoom = Math.max(v.zoom, Math.min(1, (pane.width - 16) / larguraFlow));
      const cabe = r.left >= pane.left + 4 && r.right <= pane.right - 4 && r.top >= pane.top + 4 && r.bottom <= pane.bottom - 4;
      if (cabe && zoom === v.zoom) return;
      const fx = (r.left + r.width / 2 - pane.left - v.x) / v.zoom;
      const fTopo = (r.top - pane.top - v.y) / v.zoom;
      const altura = (r.height / v.zoom) * zoom;
      const topo = Math.max(8, (pane.height - altura) / 2 - 40); // centro, um pouco acima (picker abre embaixo)
      rf.setViewport({ x: pane.width / 2 - fx * zoom, y: topo - fTopo * zoom, zoom }, { duration: 200 });
    });
    return () => cancelAnimationFrame(quadro);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const alterar = (parcial: Partial<EtapaData>) =>
    atualizarCenario((c) =>
      atribuirRaias({
        ...c,
        nodes: c.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...parcial } } : n)),
      }),
    );
  const rotulo = "block text-micro text-gray-500";

  const cadastrar = (c: EixoRapido) => {
    editar(null);
    selecionar({ cadastro: c });
  };

  // Opções do picker do eixo aberto.
  const opcoes =
    eixo === "gente"
      ? cliente.cargos.map((c) => {
          const papel = papelRapido(data, c.id);
          return {
            id: c.id,
            nome: c.nome,
            detalhe: `${formatarBRL(c.custoHora, "h")}`,
            ligado: papel !== null,
            papel,
            // Multi: o picker fica aberto para marcar várias pessoas.
            alternar: () => alterar(alternarPessoaRapido(data, c.id, cliente.cargos)),
          };
        })
      : eixo === "recursos"
        ? (cliente.recursos ?? []).map((r) => ({
            id: r.id,
            nome: r.nome,
            detalhe: r.quantidade > 1 ? `×${r.quantidade}` : "",
            ligado: (data.recursoIds ?? []).includes(r.id),
            papel: null as ReturnType<typeof papelRapido>,
            alternar: () => alterar({ recursoIds: alternarPeloSelect(data.recursoIds, r.id) }),
          }))
        : eixo === "sistemas"
          ? cliente.sistemas.map((s) => ({
              id: s.id,
              nome: s.nome,
              detalhe: "",
              ligado: (data.sistemaIds ?? []).includes(s.id),
              papel: null as ReturnType<typeof papelRapido>,
              alternar: () => alterar({ sistemaIds: alternarPeloSelect(data.sistemaIds, s.id) }),
            }))
          : [];
  const envolvidos = quadrados[0].n - (data.cargoId && cliente.cargos.some((c) => c.id === data.cargoId) ? 1 : 0);

  return (
    <div
      ref={raiz}
      role="dialog"
      aria-label={`Edição rápida: ${data.label}`}
      data-testid="edicao-rapida"
      tabIndex={-1}
      className="outline-none nowheel nodrag nopan w-[19rem] space-y-2 rounded-lg border bg-white p-3 text-xs shadow-lg"
      // Eventos do portal não devem selecionar o card nem armar seu duplo clique.
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" || (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT")) editar(null);
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        <label>
          <span className={rotulo}>{data.modo === "automatica" ? "Tempo de pessoa (min)" : "Tempo (min)"}</span>
          <CampoNumero maximo={MAXIMO.tempoMinutos} ariaLabel="Tempo (min)" permiteVazio valor={data.modo === "automatica" ? data.tempoMinutos : data.tempoMinutos || null} onChange={(n) => alterar({ tempoMinutos: n ?? 0 })} />
        </label>
        <label>
          <span className={rotulo}>Vezes / mês</span>
          <CampoNumero maximo={MAXIMO.vezesPorMes} ariaLabel="Vezes / mês" permiteVazio valor={data.frequenciaMensal || null} onChange={(n) => alterar({ frequenciaMensal: n ?? 0 })} />
        </label>
      </div>

      <div role="group" aria-label="Composição da atividade" className="grid grid-cols-4 gap-1.5">
        {quadrados.map((q) => {
          const Icone = ICONE_CADASTRO[q.id];
          const ativo = eixo === q.id;
          return (
            <button
              key={q.id}
              type="button"
              data-testid={`quadrado-rapido-${q.id}`}
              data-n={q.n}
              aria-pressed={ativo}
              aria-expanded={ativo}
              aria-controls={`picker-rapido-${id}`}
              aria-label={`${NOME_EIXO_RAPIDO[q.id]}: ${q.n ? q.nomes.join(", ") : "nenhum"}`}
              title={`${q.n ? q.nomes.join(", ") : `Nenhum vínculo em ${NOME_EIXO_RAPIDO[q.id]}`} — clique para escolher`}
              onClick={() => setEixo((a) => alternarEixoRapido(a, q.id))}
              className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border px-1 py-1.5 transition-colors ${foco} ${
                ativo
                  ? "border-blue-500 bg-blue-50 text-blue-800"
                  : q.n
                    ? "border-gray-200 text-gray-700 hover:border-blue-300 hover:bg-blue-50/50"
                    : "border-dashed border-gray-200 text-gray-600 hover:border-blue-300 hover:bg-blue-50/50"
              }`}
            >
              <span className="flex items-center gap-1">
                <Icone size={14} aria-hidden="true" className={ativo || q.n ? "text-blue-600" : "text-gray-300"} />
                <span className="text-sm font-semibold tabular-nums">{q.n}</span>
              </span>
              <span className="max-w-full truncate text-micro">{legendaQuadrado(q)}</span>
            </button>
          );
        })}
        <button
          type="button"
          data-testid="quadrado-rapido-modo"
          data-modo={data.modo}
          aria-pressed={eixo === "modo"}
          aria-expanded={eixo === "modo"}
          aria-controls={`picker-rapido-${id}`}
          aria-label={`${ROTULO_QUADRADO_MODO}: ${INFO_MODO[data.modo]?.rotulo ?? data.modo}`}
          title={`${ROTULO_QUADRADO_MODO} de execução: ${INFO_MODO[data.modo]?.rotulo ?? data.modo} — clique para escolher`}
          onClick={() => setEixo((a) => alternarEixoRapido(a, "modo"))}
          className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border px-1 py-1.5 transition-colors ${foco} ${
            eixo === "modo" ? "border-blue-500 bg-blue-50 text-blue-800" : "border-gray-200 text-gray-700 hover:border-blue-300 hover:bg-blue-50/50"
          }`}
        >
          <span className="flex h-5 items-center">
            <IconeModo modo={data.modo} tamanho={14} />
          </span>
          <span className="max-w-full truncate text-micro">{ROTULO_QUADRADO_MODO}</span>
        </button>
      </div>

      {eixo === "modo" && (
        <div
          id={`picker-rapido-${id}`}
          role="radiogroup"
          aria-label="Modo de execução"
          data-testid="picker-rapido-modo"
          className="grid grid-cols-2 gap-1 rounded-md border border-blue-200 bg-blue-50/30 p-1"
        >
          {ORDEM_MODOS.map((m) => {
            const ligado = data.modo === m;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={ligado}
                title={INFO_MODO[m].descricao}
                onClick={() => {
                  alterar({ modo: m });
                  setEixo(null); // escolha única: fecha ao escolher
                }}
                className={`flex items-center gap-1.5 rounded-md border px-1.5 py-1 text-left ${foco} ${
                  ligado ? "font-medium" : "border-transparent text-gray-700 hover:bg-white"
                }`}
                style={ligado ? { borderColor: INFO_MODO[m].cor, background: INFO_MODO[m].fundo } : undefined}
              >
                <IconeModo modo={m} tamanho={13} />
                <span className="truncate">{INFO_MODO[m].rotulo}</span>
              </button>
            );
          })}
        </div>
      )}

      {eixo && eixo !== "modo" && (
        <div
          id={`picker-rapido-${id}`}
          role="group"
          aria-label={`Escolher ${NOME_EIXO_RAPIDO[eixo]}`}
          data-testid={`picker-rapido-${eixo}`}
          className="rounded-md border border-blue-200 bg-blue-50/30 p-1"
        >
          <div className="flex items-center justify-between px-1 pb-0.5 text-micro text-gray-500">
            <span>{DICA_PICKER_RAPIDO[eixo]}</span>
            <button type="button" onClick={() => cadastrar(eixo)} className={`text-blue-700 hover:underline ${foco}`}>
              Cadastro →
            </button>
          </div>
          {opcoes.length === 0 ? (
            <div className="px-1 py-1 text-gray-500">Nada cadastrado em {NOME_EIXO_RAPIDO[eixo]}.</div>
          ) : (
            <ul className="max-h-36 space-y-0.5 overflow-y-auto">
              {opcoes.map((o) => (
                <li key={o.id} className="flex items-center gap-0.5" data-papel={o.papel ?? undefined}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={o.ligado}
                    onClick={o.alternar}
                    title={
                      eixo !== "gente"
                        ? undefined
                        : o.papel === "responsavel"
                          ? "Responsável: define o R$/h. Clique para tirar (o 1º envolvido assume)."
                          : o.papel === "envolvido"
                            ? "Envolvido: participa, não soma custo. Clique para tirar."
                            : data.cargoId
                              ? "Clique para incluir como envolvido"
                              : "Clique para definir como responsável"
                    }
                    className={`flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-1.5 py-1 text-left ${foco} ${
                      o.ligado ? "bg-blue-100 font-medium text-blue-900" : "text-gray-700 hover:bg-white"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-md border ${
                        o.ligado ? "border-blue-600 bg-blue-600 text-white" : "border-gray-300 bg-white"
                      }`}
                    >
                      {o.ligado && <Check size={10} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{o.nome}</span>
                    {o.papel === "responsavel" && (
                      <span data-testid="selo-responsavel" className="shrink-0 rounded-md bg-blue-600 px-1 text-micro font-semibold uppercase tracking-wide text-white">
                        Resp.
                      </span>
                    )}
                    {o.detalhe && <span className="shrink-0 text-micro text-gray-500 tabular-nums">{o.detalhe}</span>}
                  </button>
                  {eixo === "gente" && o.ligado && (
                    <button
                      type="button"
                      aria-label={o.papel === "responsavel" ? `${o.nome} é o responsável` : `Tornar ${o.nome} responsável`}
                      aria-pressed={o.papel === "responsavel"}
                      disabled={o.papel === "responsavel"}
                      onClick={() => alterar(tornarResponsavelRapido(data, o.id))}
                      title={o.papel === "responsavel" ? "Responsável (define o R$/h)" : "Tornar responsável (passa a definir o R$/h)"}
                      className={`shrink-0 rounded-md p-0.5 ${foco} ${o.papel === "responsavel" ? "text-amber-500" : "text-gray-300 hover:bg-white hover:text-amber-500"}`}
                    >
                      <Star size={12} aria-hidden="true" fill={o.papel === "responsavel" ? "currentColor" : "none"} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {eixo === "gente" && envolvidos > 0 && (
            <div className="px-1 pt-0.5 text-micro text-gray-500" data-testid="nota-envolvidos">
              {envolvidos} envolvido{envolvidos > 1 ? "s" : ""} · não soma{envolvidos > 1 ? "m" : ""} custo (regra atual: vale o R$/h do responsável)
            </div>
          )}
        </div>
      )}

      {/* O custo não fica em destaque na caixa; aparece aqui, ao editar. R$/h é só leitura (vem de Gente). */}
      <div className="flex items-center justify-between gap-2 text-micro text-gray-600 tabular-nums">
        <span data-testid="custo-edicao" data-situacao={situacao.estado} className="min-w-0 truncate">
          {situacao.estado === "completo" ? (
            <>Custo: <span className="font-medium text-gray-800">{formatarBRL(custo.mensal, "mês")}</span></>
          ) : (
            <span className="text-amber-800">Custo incompleto: {situacao.texto}</span>
          )}
        </span>
        <span
          className="shrink-0 text-gray-500"
          title={
            taxa.origem === "manual"
              ? "Taxa sobrescrita no painel da atividade. Escolher um cargo volta a usar o cadastro de Gente."
              : "Vem do cadastro do cargo em Gente (não editável aqui)"
          }
        >
          <output aria-label="R$/hora (Gente)" data-testid="taxa-edicao" data-origem={taxa.origem} className="text-gray-700">
            {taxa.valor === null ? "—" : formatarBRL(taxa.valor)}
          </output>
          /h
        </span>
      </div>
      <div className="flex items-center justify-between pt-1">
        <span className="text-gray-500">Enter ou Esc para fechar</span>
        <button type="button" onClick={() => editar(null)} className="rounded-md bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700">
          Concluir
        </button>
      </div>
    </div>
  );
}
