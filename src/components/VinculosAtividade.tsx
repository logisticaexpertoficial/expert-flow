"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Plus, User, Users, type LucideIcon } from "lucide-react";
import { outrosFluxosPorSistema, textoCompartilhamento } from "@/lib/bloco5-painel";
import { composicaoAtividade, resumoComposicao } from "@/lib/composicao";
import { foco } from "@/lib/foco";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { t as traduzirAtivo } from "@/lib/i18n";
import { useI18n } from "./IdiomaProvider";
import { MAX_NOME } from "@/lib/limitesEntrada";
import { MAXIMO } from "@/lib/limitesNumericos";
import { INFO_MODO, ORDEM_MODOS } from "@/lib/modos";
import { ehCelular } from "@/lib/preferencias";
import { custoRecurso } from "@/lib/recursos";
import { useBlueprint, type Cadastro } from "@/lib/store";
import type { Cliente, EtapaData } from "@/lib/tipos";
import { alternarOpcao, cadastrarPeloNome, filtrarOpcoes, mesmoNome, type LinhaVinculo, type OpcaoVinculo } from "@/lib/vinculos";
import { ICONE_CADASTRO } from "./AtalhosCadastro";
import CampoNumero from "./CampoNumero";
import IconeModo from "./IconeModo";
import LogoSistema from "./LogoSistema";

type InfoLinha = { id: LinhaVinculo; rotulo: string; vazio: string; item: string; Icone: LucideIcon; cadastro: Cadastro };
const LINHAS: InfoLinha[] = [
  { id: "responsavel", get rotulo() { return traduzirAtivo("vinculo.responsavel"); }, get vazio() { return traduzirAtivo("vinculo.escolher"); }, get item() { return traduzirAtivo("comum.cargo"); }, Icone: User, cadastro: "gente" },
  { id: "participam", get rotulo() { return traduzirAtivo("vinculo.participam"); }, get vazio() { return traduzirAtivo("vinculo.adicionar"); }, get item() { return traduzirAtivo("comum.cargo"); }, Icone: Users, cadastro: "gente" },
  { id: "recursos", get rotulo() { return traduzirAtivo("composicao.equipamentos"); }, get vazio() { return traduzirAtivo("vinculo.adicionar"); }, get item() { return traduzirAtivo("comum.equipamento"); }, Icone: ICONE_CADASTRO.recursos, cadastro: "recursos" },
  { id: "sistemas", get rotulo() { return traduzirAtivo("card.sistemas"); }, get vazio() { return traduzirAtivo("vinculo.adicionar"); }, get item() { return traduzirAtivo("comum.sistema"); }, Icone: ICONE_CADASTRO.sistemas, cadastro: "sistemas" },
];

/**
 * Quem faz, quem participa, equipamentos, sistemas e modo da atividade. Cada linha mostra o que está
 * vinculado sem precisar abrir; ao abrir, a lista aparece no próprio lugar, com busca e cadastro na hora.
 * Usada igual no painel lateral e na edição no card.
 */
export default function VinculosAtividade({ d, cliente, alterar }: { d: EtapaData; cliente: Cliente; alterar: (parcial: Partial<EtapaData>) => void }) {
  const { t } = useI18n();
  const [aberta, setAberta] = useState<LinhaVinculo | null>(null);
  const fluxoId = useBlueprint((s) => s.fluxoId);
  const selecionar = useBlueprint((s) => s.selecionar);
  const atualizarCliente = useBlueprint((s) => s.atualizarCliente);
  const comp = composicaoAtividade(d, cliente);
  const responsavel = comp.gente.find((g) => g.papel === "responsavel")?.cargo ?? null;

  const cargos = (ligado: (id: string) => boolean): OpcaoVinculo[] =>
    cliente.cargos.map((c) => ({ id: c.id, nome: c.nome, detalhe: c.custoHora > 0 ? formatarBRL(c.custoHora, "h") : t("vinculo.faltaTaxa"), ligado: ligado(c.id) }));
  const opcoesDe = (linha: LinhaVinculo): OpcaoVinculo[] => {
    if (linha === "responsavel") return cargos((id) => id === d.cargoId);
    if (linha === "participam") return cargos((id) => !!d.envolvidosIds?.includes(id)).filter((o) => o.id !== d.cargoId);
    if (linha === "recursos")
      return cliente.recursos.map((r) => {
        const custo = custoRecurso(r);
        return { id: r.id, nome: r.nome, detalhe: `${r.quantidade} ${t("vinculo.unidades")} · ${custo.estado === "completo" ? formatarBRL(custo.mensal, "mês") : t("vinculo.faltaCusto")}`, ligado: !!d.recursoIds?.includes(r.id) };
      });
    const outros = outrosFluxosPorSistema(cliente, fluxoId ?? "");
    return cliente.sistemas.map((s) => ({
      id: s.id,
      nome: s.nome,
      detalhe: [
        formatarBRL(s.custoMensal, "mês") + (s.custoPorUso ? ` + ${formatarBRL(s.custoPorUso)}/${t("vinculo.uso")}` : ""),
        outros.get(s.id) ? textoCompartilhamento(outros.get(s.id)!) : "",
      ].filter(Boolean).join(" · "),
      ligado: d.sistemaIds.includes(s.id),
    }));
  };
  const nomesDe: Record<LinhaVinculo, { id: string; nome: string }[]> = {
    responsavel: responsavel ? [responsavel] : [],
    participam: comp.gente.filter((g) => g.papel === "envolvido").map((g) => g.cargo),
    recursos: comp.recursos.map((r) => r.recurso),
    sistemas: comp.sistemas,
  };
  const faltaSistema = (d.modo === "automatica" || d.modo === "sistema") && comp.sistemas.length === 0;

  return (
    <section data-testid="composicao-caixa" aria-label={t("vinculo.quemFaz")} className="text-sm">
      <span data-testid="resumo-composicao" aria-label={resumoComposicao(comp)} className="sr-only">{resumoComposicao(comp)}</span>
      <div className="divide-y divide-gray-100 border-y border-gray-100">
        {LINHAS.map((l) => (
          <Linha
            key={l.id}
            info={l}
            valores={nomesDe[l.id]}
            aberta={aberta === l.id}
            alternar={() => setAberta((a) => (a === l.id ? null : l.id))}
            logo={l.id === "sistemas" ? (id) => <LogoSistema sistema={comp.sistemas.find((s) => s.id === id)!} tamanho={14} /> : undefined}
            aviso={l.id === "sistemas" && faltaSistema ? t("vinculo.escolhaSistema") : undefined}
          >
            {(fechar) => (
              <Lista
                info={l}
                opcoes={opcoesDe(l.id)}
                fechar={fechar}
                escolher={(id) => {
                  alterar(alternarOpcao(d, l.id, id));
                  if (l.id === "responsavel") fechar();
                }}
                criar={(nome) => {
                  // As duas gravações saem na mesma tarefa: um só Desfazer tira o cadastro e o vínculo.
                  const r = cadastrarPeloNome(cliente, l.id, nome);
                  if (r.cliente !== cliente) atualizarCliente(cliente.id, () => r.cliente);
                  // Quem já é o responsável não entra também em "Participam".
                  const jaLigado = r.id === d.cargoId || opcoesDe(l.id).some((o) => o.id === r.id && o.ligado);
                  if (!jaLigado) alterar(alternarOpcao(d, l.id, r.id));
                  if (l.id === "responsavel") fechar();
                }}
                gerenciar={() => selecionar({ cadastro: l.cadastro })}
              />
            )}
          </Linha>
        ))}
      </div>

      {responsavel && !(responsavel.custoHora > 0) && d.custoHoraManual === null && (
        <label data-testid="falta-taxa" className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <span className="min-w-0 flex-1">{t("vinculo.quantoCusta", { nome: responsavel.nome })}</span>
          <span className="w-24">
            <CampoNumero
              maximo={MAXIMO.custoHora}
              permiteVazio
              valor={null}
              placeholder="R$/h"
              ariaLabel={t("vinculo.custoHoraDe", { nome: responsavel.nome })}
              aoTerminar={(n) => {
                if (n) atualizarCliente(cliente.id, (c) => ({ ...c, cargos: c.cargos.map((k) => (k.id === responsavel.id ? { ...k, custoHora: n } : k)) }));
              }}
            />
          </span>
        </label>
      )}

      <div role="radiogroup" aria-label={t("vinculo.modoExecucao")} className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-gray-100 p-1">
        {ORDEM_MODOS.map((m) => {
          const ativo = d.modo === m;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={ativo}
              title={INFO_MODO[m].descricao}
              onClick={() => alterar({ modo: m })}
              className={`flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-md px-0.5 py-1.5 text-micro ${foco} ${ativo ? "bg-white font-semibold text-gray-900 shadow-sm" : "text-gray-700 hover:bg-white/60"}`}
            >
              <IconeModo modo={m} tamanho={15} decorativo />
              {INFO_MODO[m].rotulo}
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-xs text-gray-600">{INFO_MODO[d.modo].descricao} <span className="text-gray-500">{t("vinculo.modoNaConta")}</span></p>
      {d.modo === "automatica" && d.tempoMinutos > 0 && (
        <button type="button" onClick={() => alterar({ tempoMinutos: 0 })} className={`mt-1 rounded-md text-left text-xs text-blue-700 hover:underline ${foco}`}>
          {t("vinculo.zerarTempo")}
        </button>
      )}
    </section>
  );
}

function Linha({ info, valores, aberta, alternar, logo, aviso, children }: {
  info: InfoLinha;
  valores: { id: string; nome: string }[];
  aberta: boolean;
  alternar: () => void;
  logo?: (id: string) => React.ReactNode;
  aviso?: string;
  children: (fechar: () => void) => React.ReactNode;
}) {
  const { t } = useI18n();
  const { Icone, rotulo, vazio } = info;
  const id = useId();
  const botao = useRef<HTMLButtonElement>(null);
  /** Fecha a lista e devolve o foco à linha, para seguir pelo teclado. */
  const fechar = () => {
    alternar();
    botao.current?.focus({ preventScroll: true });
  };
  return (
    <div data-testid={`linha-${info.id}`} data-n={valores.length}>
      <button
        ref={botao}
        type="button"
        onClick={alternar}
        aria-expanded={aberta}
        aria-controls={aberta ? id : undefined}
        aria-label={`${rotulo}: ${valores.map((v) => v.nome).join(", ") || t("vinculo.nenhum")}`}
        className={`flex min-h-[40px] max-sm:min-h-[44px] w-full items-center gap-2 rounded-md px-1 py-1.5 text-left hover:bg-gray-50 ${foco}`}
      >
        <Icone size={16} aria-hidden="true" className="shrink-0 text-gray-500" />
        <span className="w-[5.75rem] shrink-0 text-xs text-gray-600">{rotulo}</span>
        <span className="flex min-w-0 flex-1 flex-wrap gap-1">
          {valores.map((v) => (
            <span key={v.id} data-testid="vinculo" className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-md bg-gray-100 px-1.5 py-0.5 text-xs font-medium text-gray-900">
              {logo?.(v.id)}
              <span className="min-w-0 break-words [overflow-wrap:anywhere]">{v.nome}</span>
            </span>
          ))}
          {!valores.length && <span className="text-xs text-gray-600">{vazio}</span>}
        </span>
        <ChevronDown size={14} aria-hidden="true" className={`shrink-0 text-gray-500 transition-transform motion-reduce:transition-none ${aberta ? "rotate-180" : ""}`} />
      </button>
      {aviso && <p className="pb-2 pl-7 text-xs text-amber-800">{aviso}</p>}
      {aberta && <div id={id}>{children(fechar)}</div>}
    </div>
  );
}

function Lista({ info, opcoes, escolher, criar, gerenciar, fechar }: {
  info: InfoLinha;
  opcoes: OpcaoVinculo[];
  escolher: (id: string) => void;
  criar: (nome: string) => void;
  gerenciar: () => void;
  fechar: () => void;
}) {
  const { t } = useI18n();
  const [busca, setBusca] = useState("");
  const caixa = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const visiveis = filtrarOpcoes(opcoes, busca);
  const nome = busca.trim();
  const podeCriar = nome.length > 0 && !opcoes.some((o) => mesmoNome(o.nome, nome));
  const unico = info.id === "responsavel";

  useEffect(() => {
    // No celular o teclado virtual não abre sozinho: ele cobriria a lista.
    if (!ehCelular()) campo.current?.focus({ preventScroll: true });
    caixa.current?.scrollIntoView({ block: "nearest" });
  }, []);

  /** Setas percorrem a busca e as opções; Esc fecha só a lista. */
  const teclado = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      fechar();
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const itens = [...(caixa.current?.querySelectorAll<HTMLElement>("input, [data-opcao]") ?? [])];
    const i = itens.indexOf(document.activeElement as HTMLElement);
    itens[Math.min(itens.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
  };
  const opcao = `flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-white ${foco}`;

  return (
    <div ref={caixa} data-testid={`lista-${info.id}`} role={unico ? "radiogroup" : "group"} aria-label={`${t("vinculo.escolher")} ${info.rotulo.toLowerCase()}`} onKeyDown={teclado} className="mb-2 scroll-mb-36 rounded-lg bg-gray-100 p-1.5">
      <input autoComplete="off"
        ref={campo}
        value={busca}
        maxLength={MAX_NOME}
        onChange={(e) => setBusca(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          e.stopPropagation();
          if (!nome) return;
          if (podeCriar && !visiveis.length) criar(nome);
          else {
            // Enter só liga: nunca desfaz um vínculo que já existia.
            const alvo = visiveis.find((o) => mesmoNome(o.nome, nome)) ?? visiveis.find((o) => !o.ligado);
            if (alvo && !alvo.ligado) escolher(alvo.id);
          }
          setBusca("");
        }}
        aria-label={`${t("vinculo.buscarCriar")} ${info.item}`}
        placeholder={`${t("vinculo.buscarCriar")} ${info.item}`}
        className="mb-1 w-full rounded-md border bg-white px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      <ul className="nowheel max-h-44 overflow-y-auto">
        {visiveis.map((o) => (
          <li key={o.id}>
            <button type="button" data-opcao role={unico ? "radio" : "checkbox"} aria-checked={o.ligado} onClick={() => escolher(o.id)} className={opcao}>
              <span className="min-w-0 flex-1">
                <span className={`block break-words [overflow-wrap:anywhere] ${o.ligado ? "font-semibold text-gray-900" : "text-gray-800"}`}>{o.nome}</span>
                <span className="block text-xs text-gray-600">{o.detalhe}</span>
              </span>
              <Check size={16} aria-hidden="true" className={`shrink-0 text-blue-700 ${o.ligado ? "" : "invisible"}`} />
            </button>
          </li>
        ))}
        {!visiveis.length && !podeCriar && <li className="px-2 py-1.5 text-xs text-gray-600">{t("vinculo.nada")}</li>}
        {podeCriar && (
          <li>
            <button type="button" data-opcao onClick={() => { criar(nome); setBusca(""); }} className={`${opcao} text-blue-700`}>
              <Plus size={16} aria-hidden="true" className="shrink-0" />
              <span className="min-w-0 break-words [overflow-wrap:anywhere]">{t("vinculo.criar")} “{nome}”</span>
            </button>
          </li>
        )}
      </ul>
      <div className="mt-1 flex items-center justify-between gap-2 border-t border-gray-200 px-2 pt-1 text-xs text-gray-600">
        <span>{info.id === "participam" ? t("vinculo.naoSoma") : unico ? t("vinculo.defineCusto") : info.id === "recursos" ? t("vinculo.contaUmaVez") : t("vinculo.mensalidadeUmaVez")}</span>
        <button type="button" onClick={gerenciar} className={`rounded-md text-blue-700 hover:underline ${foco}`}>{t("vinculo.abrirCadastro")}</button>
      </div>
    </div>
  );
}
