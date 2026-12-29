"use client";
import { carregarRascunho } from "./DialogosSobDemanda";
import { estadoDoProposto, rotuloEstadoProposto } from "@/lib/estadoProposto";

import { useState } from "react";
import { filtrarFluxos, ordenarFluxos } from "@/lib/cliente";
// Mesmos formatos de R$, com o sufixo ("/mês") no idioma escolhido.
import { brl as formatarBRL, brlCompacto as formatarBRLCompacto } from "@/lib/i18n/formato";
import { resumoCenario } from "@/lib/custos";
import { plural, variacaoDeCusto } from "@/lib/formato";
import { useI18n } from "./IdiomaProvider";
import { t } from "@/lib/i18n";
import { contarAtividades } from "@/lib/elementos";

import { avisarExclusao } from "./AvisoDesfazer";
import { useDialogo } from "./Dialogo";
import MenuMais from "./MenuMais";

import { BookmarkPlus, Copy, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { criarModeloUsuario } from "@/lib/modelosUsuario";
import { ehCelular, usePreferencias } from "@/lib/preferencias";
import { useRegistros } from "@/lib/registros";
import { duplicarFluxo } from "@/lib/operacoes";
import { criarFluxoComEsqueleto } from "@/lib/fluxoInicial";
import { useBlueprint, useClienteAtual } from "@/lib/store";
import type { Fluxo } from "@/lib/tipos";

export default function ListaFluxos() {
  useI18n(); // redesenha na troca de idioma (os textos abaixo usam o idioma ativo)
  const { pedirTexto, confirmar } = useDialogo();
  const [aviso, setAviso] = useState<string | null>(null);
  const abrirRascunho = usePreferencias((s) => s.abrirRascunho);
  const carregarRegistros = useRegistros((s) => s.carregar);
  const salvarModelo = useRegistros((s) => s.salvarModelo);
  const cliente = useClienteAtual();
  const [ordem, setOrdem] = useState<"nome" | "custo">("nome");
  const [busca, setBusca] = useState("");
  const fluxoId = useBlueprint((s) => s.fluxoId);
  const selecionar = useBlueprint((s) => s.selecionar);
  const atualizarCliente = useBlueprint((s) => s.atualizarCliente);
  const atualizarFluxo = useBlueprint((s) => s.atualizarFluxo);
  if (!cliente) return null;

  const abrir = (f: Fluxo) => {
    selecionar({ fluxoId: f.id, etapaSelecionadaId: null });
    // v0.6.1 — no celular a navegação é sobreposta: some para mostrar o fluxo aberto.
    if (ehCelular()) usePreferencias.getState().definir({ nav: false });
  };

  const novo = async () => {
    const nome = (await pedirTexto(t("fluxo.nome")))?.trim();
    if (!nome) return;
    const f = criarFluxoComEsqueleto(nome);
    atualizarCliente(cliente.id, (c) => ({ ...c, fluxos: [...c.fluxos, f] }));
    abrir(f);
  };

  const renomear = async (f: Fluxo) => {
    const nome = (await pedirTexto(t("fluxo.novoNome"), f.nome))?.trim();
    if (nome) atualizarFluxo(cliente.id, f.id, (x) => ({ ...x, nome }));
  };

  const duplicar = (f: Fluxo) => {
    const copia = duplicarFluxo(f);
    atualizarCliente(cliente.id, (c) => ({ ...c, fluxos: [...c.fluxos, copia] }));
    abrir(copia);
  };

  const salvarComoModelo = async (f: Fluxo) => {
    const nome = (await pedirTexto(t("fluxo.nomeModelo"),f.nome.replace(/^\[[^\]]+\]\s*/, "")))?.trim();
    if (!nome) return;
    await carregarRegistros();
    const ok = await salvarModelo(criarModeloUsuario(cliente, f.id, nome));
    setAviso(ok ? t("fluxo.modeloSalvo", { nome }) : t("fluxo.modeloFalhou"));
    setTimeout(() => setAviso(null), 5000);
  };

  const excluir = async (f: Fluxo) => {
    if (!(await confirmar(t("fluxo.confirmarExcluir", { nome: f.nome })))) return;
    const restantes = cliente.fluxos.filter((x) => x.id !== f.id);
    atualizarCliente(cliente.id, (c) => ({ ...c, fluxos: restantes }));
    if (fluxoId === f.id) selecionar({ fluxoId: restantes[0]?.id ?? null, etapaSelecionadaId: null });
    avisarExclusao(t("fluxo.excluido", { nome: f.nome }));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col print:hidden">
      <div className="flex items-center justify-between px-4 pb-1 pt-3">
        <span className="text-xs font-semibold uppercase text-gray-500">{t("fluxo.lista")}</span>
        <span className="flex items-center gap-2">
          <button onMouseEnter={() => { void carregarRascunho(); }} onFocus={() => { void carregarRascunho(); }} onClick={() => abrirRascunho(true)} className="text-gray-500 hover:text-gray-800" title={t("fluxo.rascunhoTitulo")} aria-label={t("fluxo.deTexto")}>
            <FileText size={15} aria-hidden="true" />
          </button>
          <button onClick={novo} className="text-blue-600 hover:text-blue-800" title={t("fluxo.novo")} aria-label={t("fluxo.novo")}>
            <Plus size={16} aria-hidden="true" />
          </button>
        </span>
      </div>
      <div className="px-4 py-2 space-y-2 text-xs">
        <button className="block text-blue-700 hover:underline" onClick={() => { selecionar({ fluxoId: null, etapaSelecionadaId: null, cadastro: null }); if (ehCelular()) usePreferencias.getState().definir({ nav: false }); }}>{t("app.visaoCliente")}</button>
        {cliente.fluxos.length > 1 && <label>{t("fluxo.ordenarPor")} <select aria-label={t("fluxo.ordenar")} value={ordem} onChange={(e) => setOrdem(e.target.value as "nome" | "custo")}><option value="nome">{t("fluxo.ordemNome")}</option><option value="custo">{t("fluxo.ordemCusto")}</option></select></label>}
        {cliente.fluxos.length > 5 && <input autoComplete="off" aria-label={t("fluxo.buscar")} placeholder={t("fluxo.buscar")} className="w-full rounded-md border px-2 py-1" value={busca} onChange={(e) => setBusca(e.target.value)} />}
      </div>
      <div className="flex-1 overflow-auto p-2 space-y-0.5">
        {cliente.fluxos.length === 0 && <p className="px-2 text-sm text-gray-500">{t("fluxo.nenhum")}</p>}
        {ordenarFluxos(filtrarFluxos(cliente.fluxos, cliente.fluxos.length > 5 ? busca : ""), ordem, cliente).map((f) => (
          <div key={f.id} className={`rounded-md text-sm ${fluxoId === f.id ? "bg-blue-50 text-blue-700" : "hover:bg-gray-100"}`}>
            <button onClick={() => abrir(f)} className="w-full text-left px-3 pt-2 pb-1 min-w-0 break-words [hyphens:none]" title={f.nome}>
              {f.nome}
            </button>
            <p data-testid="lista-fluxo-total" title={formatarBRL(resumoCenario(f.atual, cliente).totalMensal, "mês")} className="px-3 pb-1 text-xs tabular-nums text-gray-600">
              {t("comum.atual")}: {valorLista(resumoCenario(f.atual, cliente).totalMensal)}
            </p>
            {/* Auditoria N14: o texto do Proposto ocupa a linha toda (antes dividia a linha com 4 ícones e quebrava em 7 linhas). */}
            <p className="px-3 pb-1 text-xs text-gray-600">
              {plural(contarAtividades(f.atual), t("comum.atividade"), t("comum.atividades"))}<span className="block">{f.proposto ? `${t("comum.proposto")}: ${rotuloEstadoProposto(estadoDoProposto(f)!).toLocaleLowerCase("pt-BR")} · ${listaVariacao(resumoCenario(f.atual, cliente).totalMensal - resumoCenario(f.proposto, cliente).totalMensal)}` : t("fluxo.semProposto")}</span>
            </p>
            <div className="flex items-center justify-end gap-2 px-3 pb-2 text-gray-600">
              <button onClick={() => renomear(f)} title={t("comum.renomear")} aria-label={t("fluxo.renomear", { nome: f.nome })} className="hover:text-gray-700">
                <Pencil size={13} aria-hidden="true" />
              </button>
              <button onClick={() => duplicar(f)} title={t("comum.duplicar")} aria-label={t("fluxo.duplicar", { nome: f.nome })} className="hover:text-gray-700">
                <Copy size={13} aria-hidden="true" />
              </button>
              <button onClick={() => salvarComoModelo(f)} title={t("fluxo.salvarModelo")} aria-label={t("fluxo.salvarModeloDe", { nome: f.nome })} className="hover:text-blue-700">
                <BookmarkPlus size={13} aria-hidden="true" />
              </button>
              <MenuMais
                rotulo={t("fluxo.maisAcoes", { nome: f.nome })}
                tamanho={13}
                classeBotao="rounded-md hover:text-gray-700"
                itens={[{ rotulo: t("fluxo.excluir"), icone: Trash2, perigo: true, onClick: () => excluir(f) }]}
              />
            </div>
          </div>
        ))}
      </div>
      {aviso && (
        <p role="status" className="border-t bg-blue-50 px-3 py-2 text-xs text-blue-800">
          {aviso}
        </p>
      )}
    </div>
  );
}

function listaVariacao(economia: number) { const v = variacaoDeCusto(economia); return v.tipo === "igual" ? t("fluxo.semDiferenca") : `${v.tipo === "economia" ? t("fluxo.economiaSeta") : t("fluxo.aumentoSeta")} ${valorLista(v.abs)}`; }
function valorLista(n: number) { return Math.abs(n) < 10000 ? formatarBRL(n, "mês") : formatarBRLCompacto(n, "mês"); }
