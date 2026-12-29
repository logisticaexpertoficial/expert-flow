"use client";

import Comparativo from "./Comparativo";
import { foco } from "@/lib/foco";
import { arquivoExcedeLimite, ERRO_TAMANHO } from "@/lib/limitesEntrada";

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
import { formatarBRL, formatarData, plural } from "@/lib/formato";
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
      const escolha = await escolher(`Já existe uma cópia deste modelo em “${salvo.nome}”.`, {
        titulo: "Criar cópia",
        principal: "Criar nova cópia",
        alternativa: "Abrir cliente existente",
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
    const nome = await pedirTexto("Criar uma cópia editável deste modelo. Nome do cliente:", sugestao);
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
    const acao = existente ? "Abrir cliente existente" : "Criar em novo cliente";
    return <>
      <button onClick={() => mostrarPrevia({ ...criar(), origem })} aria-label={`Ver exemplo: ${rotulo}`} className={acaoSecundaria}>Ver exemplo</button>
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
    const nome = (await pedirTexto("Nome do modelo:", limparNomeExemplo(fluxoAberto.nome)))?.trim();
    if (!nome) return;
    await salvarModelo(criarModeloUsuario(cliente, fluxoAberto.id, nome));
    setAba("meus");
  };
  const temPacote = meus.length > 0 || marcaPreenchida(marca);
  const exportarPacote = () => {
    baixarJSON(nomeArquivoPacoteConsultor(), criarPacoteConsultor(meus, marca));
    setStatusPacote({
      erro: false,
      texto: `Pacote exportado: ${plural(meus.length, "modelo", "modelos")}${marcaPreenchida(marca) ? " + sua marca" : ""}. Importe-o em outro navegador por "Importar pacote".`,
    });
  };
  const importarArquivo = async (arquivo: File | undefined) => {
    if (!arquivo) return;
    setAba("meus");
    if (arquivoExcedeLimite(arquivo)) return setStatusPacote({ erro: true, texto: ERRO_TAMANHO });
    const r = lerPacoteConsultor(await arquivo.text());
    if (!r.ok) return setStatusPacote({ erro: true, texto: r.erros.join(" ") });
    const p = r.valor;
    let trocar = marcaPreenchida(p.marca);
    if (marcaPrecisaConfirmar(marca, p.marca))
      trocar = await confirmar(
        `O pacote traz outra marca (${p.marca.nome || p.marca.empresa || "sem nome"}). Substituir a sua marca atual (${marca.nome || marca.empresa || "sem nome"})?`,
        false,
      );
    const s = await importarPacote(p, trocar);
    if (!s.ok) return setStatusPacote({ erro: true, texto: "Não foi possível gravar o pacote neste navegador. Nada foi alterado." });
    const partes = [
      s.novos ? `${plural(s.novos, "modelo novo", "modelos novos")}` : "nenhum modelo novo",
      s.repetidos ? `${plural(s.repetidos, "já existia", "já existiam")}` : "",
      s.marcaTrocada ? "marca atualizada" : marcaPreenchida(p.marca) ? "marca mantida" : "",
      p.descartados ? `${plural(p.descartados, "modelo inválido ignorado", "modelos inválidos ignorados")}` : "",
    ].filter(Boolean);
    setStatusPacote({ erro: false, texto: `Pacote importado: ${partes.join(" · ")}.` });
  };
  const remover = async (m: ModeloUsuario) => {
    if (await confirmar(`Excluir o modelo "${m.nome}"?\n\nFluxos já criados a partir dele não mudam.`)) await removerModelo(m.id);
  };

  const abaAtual: Aba = aba ?? (meus.length > 0 ? "meus" : "prontos");
  const outros = MODELOS.filter((m) => !m.essencial);
  const destaque = outros.filter((m) => resumos.get(m.id)!.fluxos > 1);
  const porArea = outros.filter((m) => resumos.get(m.id)!.fluxos <= 1);
  const ABAS: { id: Aba; rotulo: string; total: number }[] = [
    { id: "prontos", rotulo: "Prontos por área", total: MODELOS.length },
    { id: "meus", rotulo: "Meus modelos", total: meus.length },
  ];

  const cartaoPronto = (m: (typeof MODELOS)[number], largo: boolean) => {
    const r = resumos.get(m.id)!;
    const titulo = m.nome;
    return (
      <li
        key={m.id}
        data-testid={`modelo-${m.id}`}
        className={`group flex flex-col rounded-xl border border-gray-200 bg-white p-4 transition hover:border-blue-300 hover:shadow-sm ${largo ? "sm:col-span-2" : ""}`}
      >
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full bg-gray-100 px-2 py-0.5 text-micro font-medium text-gray-600 ${m.referencia ? "cursor-help" : ""}`}
            title={m.referencia ? `Referência técnica: ${m.referencia}` : undefined}
            data-testid={m.referencia ? "referencia-modelo" : undefined}
          >
            {m.frente ?? m.area}
          </span>
          {r.fluxos > 1 && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-micro font-medium text-blue-700">{r.fluxos} fluxos · ciclo completo</span>}
        </div>
        <h4 className="mt-2.5 text-destaque font-semibold leading-snug text-gray-900">{titulo}</h4>
        <p className={`mt-1 text-sm leading-relaxed text-gray-600 ${largo ? "" : "line-clamp-2"}`} title={m.descricao}>{m.descricao}</p>
        <p className="mt-2 text-xs text-gray-500" data-testid="vinculos-modelo" title="O que já vem ligado às caixas: cargos (Gente), equipamentos e sistemas">
          {plural(r.atividades, "atividade", "atividades")} · {plural(r.cargos, "cargo", "cargos")} · {plural(r.recursos, "equipamento", "equipamentos")} · {plural(r.sistemas, "sistema", "sistemas")}
        </p>
        <p className="mt-1 text-xs tabular-nums text-gray-500">
          Atual {formatarBRL(r.atualMensal, "mês")}
          {r.economiaMensal !== null && <span className="text-economia"> · economia {formatarBRL(r.economiaMensal, "mês")}</span>}
        </p>
        <div aria-hidden="true" className="flex-1" />
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-3">
          {acoes(() => {
            const c = criarClienteDeModelo(m.id);
            return { cliente: c, fluxoId: c.fluxos[c.fluxos.length - 1].id };
          }, titulo, m.id)}
          {cliente && !m.somenteClienteNovo && (
            <button onClick={() => adicionar(m.id)} aria-label={`Usar em ${cliente.nome}: ${titulo}`} className={acaoSecundaria}>
              Usar em {cliente.nome}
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
              <button onClick={() => { setRelatorioPrevia(false); setPrevia(null); }} className={acaoSecundaria}>Sair do exemplo</button>
              <button onClick={() => void copiar({ ...previa, fluxoId: fluxoPrevia.id })} className={acaoPrincipal}>
                Criar cópia
              </button>
            </div>
            <p className="mt-2 text-sm text-gray-600">Só visualização — nada é salvo</p>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
              <label>Fluxo <select className="max-w-full rounded-md border p-1" value={fluxoPrevia.id}
                onChange={(e) => abrirFluxoPrevia(previa, e.target.value)}>
                {previa.cliente.fluxos.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
              </select></label>
              <label>Cenário <select className="rounded-md border p-1" value={cenarioPrevia} disabled={relatorioPrevia}
                onChange={(e) => {
                  const visao = e.target.value as VisaoPrevia;
                  setCenarioPrevia(visao);
                  gravarVisaoFluxo(armazemLocal(), alvoPrevia(previa, fluxoPrevia), {
                    cenario: visao === "proposto" ? "proposto" : "atual",
                    visao: visao === "comparativo" ? "comparativo" : "desenho",
                  });
                }}>
                <option value="atual">Atual</option>
                {fluxoPrevia.proposto && <>
                  <option value="proposto">Proposto</option>
                  <option value="comparativo">Atual × Proposto</option>
                </>}
              </select></label>
              <button type="button" className={acaoSecundaria} aria-expanded={relatorioPrevia} onClick={() => setRelatorioPrevia(!relatorioPrevia)}>
                {relatorioPrevia ? "Voltar ao fluxo" : "Abrir relatório do exemplo"}
              </button>
            </div>
          </header>
          {relatorioPrevia && (
            <div className="min-h-0 flex-1 overflow-auto bg-gray-100 p-2 sm:p-4" aria-label="Relatório do exemplo" role="region" tabIndex={0}>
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
              <h2 id="titulo-modelos" className="text-lg font-semibold text-gray-900">Modelos por área</h2>
              <p className="mt-0.5 text-sm text-gray-500">Pontos de partida com Atual × Proposto prontos. Ajuste tempos, volumes e custos ao seu cliente.</p>
            </div>
            <button onClick={() => abrirModelos(false)} aria-label="Fechar modelos" className={`-mr-1 shrink-0 rounded-md p-1.5 text-gray-600 hover:bg-gray-100 hover:text-gray-800 ${foco}`}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <div role="tablist" aria-label="Tipo de modelo" className="mt-4 flex gap-5">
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
                <h3 className="text-sm font-semibold text-gray-900">Essenciais de logística · 80/20</h3>
                <p className="mb-3 mt-0.5 text-xs text-gray-500">
                  As 5 frentes que concentram tempo e custo do armazém. Caixas já ligadas a Gente (responsável + envolvidos), Equipamentos e Sistemas.
                </p>
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {MODELOS_ESSENCIAIS.map((m) => cartaoPronto(m, false))}
                  <li data-testid="modelo-pacote-essenciais" className="flex flex-col rounded-xl border border-dashed border-blue-300 bg-blue-50/40 p-4">
                    <div className="flex items-center gap-2">
                      <Layers size={14} aria-hidden="true" className="text-blue-600" />
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-micro font-medium text-blue-700">{pacote.fluxos} fluxos</span>
                    </div>
                    <h4 className="mt-2.5 text-destaque font-semibold leading-snug text-gray-900">As 5 frentes de uma vez</h4>
                    <p className="mt-1 text-sm leading-relaxed text-gray-600">Recebimento, armazenagem, separação, inventário e expedição no mesmo cliente.</p>
                    <p className="mt-3 text-xs tabular-nums text-economia">Economia somada {formatarBRL(pacote.economiaMensal, "mês")}</p>
                    <div aria-hidden="true" className="flex-1" />
                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-blue-100 pt-3">
                      {acoes(() => {
                        const c = criarClienteEssenciais();
                        return { cliente: c, fluxoId: c.fluxos[0].id };
                      }, "as 5 frentes", "essenciais")}
                      {cliente && <button onClick={adicionarEssenciais} aria-label={`Usar as 5 em ${cliente.nome}: as 5 frentes`} className={acaoSecundaria}>Usar as 5 em {cliente.nome}</button>}
                    </div>
                  </li>
                </ul>
              </div>
              <div className="mt-6" data-testid="modelos-mais">
                <h3 className="mb-3 text-sm font-semibold text-gray-900">Mais modelos</h3>
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {destaque.map((m) => cartaoPronto(m, true))}
                  {porArea.map((m) => cartaoPronto(m, m.id === "cd-exemplo"))}
                </ul>
              </div>
              <p className="mt-4 text-xs text-gray-500">Os modelos prontos usam valores de exemplo.</p>
            </section>
          ) : (
            <section id="conteudo-modelos-meus" role="tabpanel" aria-labelledby="aba-modelos-meus" aria-label="Meus modelos" data-testid="meus-modelos">
              <div className="mb-3 flex items-center gap-1">
                <p className="mr-auto text-sm text-gray-600">Fluxos que você salvou para reutilizar em outros clientes.</p>
                <button
                  onClick={exportarPacote}
                  disabled={!temPacote}
                  title={temPacote ? `Baixa um arquivo ${EXTENSAO_PACOTE_CONSULTOR} com seus modelos e sua marca (logo, nome, empresa, contato) para usar em outro navegador.` : "Salve um modelo ou preencha sua marca no relatório para exportar."}
                  className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-gray-700 hover:bg-white hover:shadow-sm disabled:cursor-not-allowed disabled:text-gray-500 disabled:hover:bg-transparent disabled:hover:shadow-none ${foco}`}
                >
                  <Download size={14} aria-hidden="true" /> Exportar pacote
                </button>
                <button
                  onClick={() => arquivoPacote.current?.click()}
                  title={`Importa um arquivo ${EXTENSAO_PACOTE_CONSULTOR}: soma os modelos aos seus (nada é apagado) e oferece trocar a marca.`}
                  className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-gray-700 hover:bg-white hover:shadow-sm ${foco}`}
                >
                  <Upload size={14} aria-hidden="true" /> Importar pacote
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
                  title={`Guarda "${fluxoAberto.nome}" (com subprocessos, cargos e sistemas usados) como modelo neste navegador.`}
                  className={`mb-3 flex w-full items-center gap-3 rounded-xl border border-dashed border-blue-300 bg-white px-4 py-3 text-left hover:border-blue-400 hover:bg-blue-50/50 ${foco}`}
                >
                  <BookmarkPlus size={18} aria-hidden="true" className="shrink-0 text-blue-600" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-blue-800">Salvar o fluxo aberto como modelo</span>
                    <span className="block truncate text-xs text-gray-500">{fluxoAberto.nome}</span>
                  </span>
                </button>
              )}
              {meus.length === 0 ? (
                <div className="rounded-xl border border-dashed bg-white px-4 py-8 text-center">
                  <p className="text-sm font-medium text-gray-700">Nenhum modelo seu ainda</p>
                  <p className="mt-1 text-xs text-gray-500">Salve um fluxo pronto para reutilizar em outros clientes, ou importe um pacote.</p>
                  <button onClick={() => setAba("prontos")} className={`mt-3 rounded-md px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 ${foco}`}>
                    Ver modelos prontos →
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
                          <button onClick={() => remover(m)} aria-label={`Excluir modelo ${m.nome}`} title="Excluir modelo" className={`-mr-1 -mt-1 shrink-0 rounded-md p-1.5 text-gray-600 hover:bg-red-50 hover:text-red-600 ${foco}`}>
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                        <p className="mt-1 text-xs text-gray-500">
                          {plural(r.atividades, "atividade", "atividades")}
                          {r.fluxos > 1 ? ` · ${plural(r.fluxos - 1, "subprocesso", "subprocessos")}` : ""}
                          {r.temProposto ? " · com Proposto" : ""}
                        </p>
                        <p className="text-xs text-gray-500">Salvo em {formatarData(m.criadoEm)}</p>
                        <div aria-hidden="true" className="flex-1" />
                        <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-3">
                          {acoes(() => {
                            const c = clienteDeModeloUsuario(m);
                            return { cliente: c, fluxoId: c.fluxos[0].id };
                          }, m.nome, `usuario:${m.id}`)}
                          {cliente && <button onClick={() => usarMeu(m)} aria-label={`Usar em ${cliente.nome}: ${m.nome}`} className={acaoSecundaria}>Usar em {cliente.nome}</button>}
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
