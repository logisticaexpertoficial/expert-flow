"use client";

import { gerarBackup } from "@/lib/backup";
import { baixarJSON } from "@/lib/download";
import SeloExemplo from "@/components/SeloExemplo";
import { temTextoLongo } from "@/lib/limitesEntrada";
import { useEffect, useMemo, useState } from "react";
import AvisoBackup, { useUltimoBackup } from "@/components/AvisoBackup";
import RecuperarDados, { ExportarQuarentena } from "@/components/RecuperarDados";
import { regraBackup } from "@/lib/lembreteBackup";
import Onboarding from "@/components/Onboarding";
import BoasVindas, { CHAVE_BOAS_VINDAS } from "@/components/BoasVindas";
import EstadoVazio from "@/components/EstadoVazio";
import DialogosSobDemanda from "@/components/DialogosSobDemanda";
import AvisoHistorico from "@/components/AvisoHistorico";
import AvisoDesfazer from "@/components/AvisoDesfazer";
import { acaoDoAtalho, ehCampoDeTexto } from "@/lib/historico";
import { CHAVE_ONBOARDING, clienteTemFluxoDesenhado, estadoOnboarding, type RegistroOnboarding } from "@/lib/onboarding";
import PainelCadastro from "@/components/PainelCadastro";
import Sidebar from "@/components/Sidebar";
import WorkflowCanvas from "@/components/WorkflowCanvas";
import { NOME_CLIENTE_MIGRADO } from "@/lib/migracao";
import { Menu } from "lucide-react";
import BarraFluxo from "@/components/BarraFluxo";
import AtalhosCadastro from "@/components/AtalhosCadastro";
import MenuCelular from "@/components/MenuCelular";
import { usePreferencias } from "@/lib/preferencias";
import { useBlueprint, useClienteAtual, useFluxoAtual } from "@/lib/store";
import { useCelular } from "@/components/useCelular";
import { useIA } from "@/lib/ia/estado";
import { lerEntrada, semEntrada } from "@/lib/entrada";
import dynamic from "next/dynamic";

function Carregando() {
  return <span role="status" className="p-2 text-sm text-gray-500">Carregando…</span>;
}

const VisaoCliente = dynamic(() => import("@/components/VisaoCliente"), { loading: Carregando });

const TEXTO_SALVAMENTO = {
  salvo: "Salvo neste navegador",
  pendente: "Alterações pendentes…",
  gravando: "Salvando…",
  erro: "Erro ao salvar! Exporte um backup.",
  "outra-aba": "Dados alterados em outra aba — recarregue esta página (F5). Edições aqui não serão salvas.",
};

export default function Editor() {
  const dados = useBlueprint((s) => s.dados);
  const recuperado = useBlueprint((s) => s.recuperado);
  const falhaCopia = useBlueprint((s) => s.falhaCopia);
  const textoLongo = useMemo(() => temTextoLongo(dados), [dados]);
  const ultimoBackup = useUltimoBackup();
  const carregar = useBlueprint((s) => s.carregar);
  const carregamento = useBlueprint((s) => s.carregamento);
  const erro = useBlueprint((s) => s.erroCarregamento);
  const origem = useBlueprint((s) => s.origem);
  const salvamento = useBlueprint((s) => s.salvamento);
  const [pedidoAnalise, setPedidoAnalise] = useState(0);
  const [mostrarGravando, setMostrarGravando] = useState(false);
  useEffect(() => {
    if (salvamento !== "gravando") { setMostrarGravando(false); return; }
    const timer = setTimeout(() => setMostrarGravando(true), 180);
    return () => clearTimeout(timer);
  }, [salvamento]);
  const estadoSalvamento = salvamento === "gravando" && !mostrarGravando ? "pendente" : salvamento;
  const textoSalvamento = TEXTO_SALVAMENTO[estadoSalvamento];
  const cliente = useClienteAtual();
  const fluxo = useFluxoAtual();
  const nav = usePreferencias((s) => s.nav);
  const celular = useCelular();
  const carregarLayout = usePreferencias((s) => s.carregar);
  const alternarLayout = usePreferencias((s) => s.alternar);

  const [registroOnboarding, setRegistroOnboarding] = useState<RegistroOnboarding>(null);
  const [preferenciaLida, setPreferenciaLida] = useState(false);
  const [boasVindas, setBoasVindas] = useState(false);
  useEffect(() => {
    try {
      const valor = localStorage.getItem(CHAVE_ONBOARDING);
      if (valor === "dispensado" || valor === "concluido") setRegistroOnboarding(valor);
      // Primeira visita: a história Atual × Proposto aparece uma vez (quem dispensou o onboarding não vê).
      setBoasVindas(!localStorage.getItem(CHAVE_BOAS_VINDAS) && valor !== "dispensado");
    } catch { /* Sem armazenamento, a preferência vale nesta sessão. */ }
    setPreferenciaLida(true);
  }, []);
  const onboarding = estadoOnboarding(cliente, registroOnboarding);
  const mostrarOnboarding = preferenciaLida && onboarding.visivel && !boasVindas;
  const fecharBoasVindas = () => {
    setBoasVindas(false);
    try { localStorage.setItem(CHAVE_BOAS_VINDAS, "visto"); } catch { /* Só nesta sessão. */ }
  };
  const registrarOnboarding = (valor: Exclude<RegistroOnboarding, null>) => {
    setRegistroOnboarding(valor);
    try { localStorage.setItem(CHAVE_ONBOARDING, valor); } catch { /* Mantém a sessão funcional. */ }
  };
  useEffect(() => {
    if (preferenciaLida && onboarding.completo && registroOnboarding === null) {
      setRegistroOnboarding("concluido");
      try { localStorage.setItem(CHAVE_ONBOARDING, "concluido"); } catch { /* Preferência apenas em memória. */ }
    }
  }, [preferenciaLida, onboarding.completo, registroOnboarding]);

  useEffect(() => {
    carregarLayout();
    const entrada = lerEntrada(window.location.search);
    void carregar(entrada).then(() => {
      // Só limpa depois de aplicado: um F5 não repete a ação; ?code= e ?state= ficam intactos.
      if (entrada && useBlueprint.getState().carregamento === "ok") {
        window.history.replaceState(window.history.state, "", semEntrada(window.location.href));
      }
    });
  }, [carregar, carregarLayout]);

  // Volta do login da IA (OpenRouter): conclui a conexão e reabre o Rascunho com o texto que estava lá.
  useEffect(() => {
    void useIA.getState().concluir().then((reabrir) => {
      if (reabrir === "rascunho") usePreferencias.getState().abrirRascunho(true);
      else if (reabrir === "janela") useIA.setState({ janela: true });
    });
    useIA.getState().atualizar();
  }, []);

  // Atalhos: [ = navegação, ] = painel (fora de campos de texto).
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("input, textarea, select, [contenteditable=true]")) return;
      if (e.key === "[") alternarLayout("nav");
      else if (e.key === "]") alternarLayout("painel");
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [alternarLayout]);

  // Desfazer/Refazer global: Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z ou Ctrl+Y. Em campos de texto vale o desfazer nativo;
  // com uma janela (diálogo) aberta, nada muda por baixo dela.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const t = e.target as Element | null;
      const acao = acaoDoAtalho({
        key: e.key,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
        emCampoDeTexto: ehCampoDeTexto(t) || ehCampoDeTexto(document.activeElement),
      });
      if (!acao) return;
      if (t?.closest?.("[role=dialog], [role=alertdialog]") || document.querySelector("[aria-modal=true]")) return;
      e.preventDefault();
      const s = useBlueprint.getState();
      if (acao === "desfazer") s.desfazer();
      else s.refazer();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  if (carregamento === "carregando") return <main id="conteudo-principal" tabIndex={-1} className="p-8 text-gray-500">Carregando…</main>;
  if (carregamento === "erro") {
    return (
      <main id="conteudo-principal" tabIndex={-1} className="p-8 max-w-xl">
        <h1 className="text-lg font-semibold text-red-700 mb-2">Não foi possível ler os dados salvos</h1>
        <p className="text-sm text-gray-700 mb-2">
          Para proteger seus dados, nada será gravado até o problema ser resolvido.
        </p>
        <pre className="text-xs bg-gray-100 p-3 rounded-md whitespace-pre-wrap">{erro}</pre>
        <RecuperarDados />
      </main>
    );
  }

  return (
    <div className="relative flex h-dvh">
      {nav && <Sidebar onboardingVisivel={mostrarOnboarding} />}
      <main id="conteudo-principal" tabIndex={-1} inert={nav && celular} className="flex-1 flex flex-col min-w-0">
        {textoLongo && <p role="status" className="bg-amber-50 px-3 text-sm">Há textos salvos acima de 10.000 caracteres. Foram preservados; exporte um backup antes de editar.</p>}
        {/* Barra única: navegação ([), onde estou (cliente / fluxo), controles do fluxo e salvamento.
            v0.7.0 — no celular, 1 linha: ☰ · fluxo · cenário · ⋯ (o resto mora no menu "Mais ações"). */}
        <header className="border-b bg-white px-3 py-1.5 flex flex-wrap items-center gap-3 xl:max-2xl:gap-1 min-h-[44px] max-sm:gap-x-1.5 max-sm:gap-y-1 max-sm:px-1.5 max-sm:py-0">
          <button
            onClick={() => alternarLayout("nav")}
            aria-pressed={nav}
            aria-label={nav ? "Ocultar navegação" : "Mostrar navegação"}
            title={`${nav ? "Ocultar" : "Mostrar"} navegação: clientes, fluxos e modelos (atalho: [)`}
            className={`shrink-0 rounded-md p-1.5 max-sm:flex max-sm:h-11 max-sm:w-11 max-sm:items-center max-sm:justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${nav ? "bg-blue-50 text-blue-700" : "text-gray-600 hover:bg-gray-100"}`}
          >
            <Menu size={18} aria-hidden="true" />
          </button>
          <h1 className={`min-w-0 max-w-[20rem] max-xl:max-w-[7rem] shrink truncate text-sm font-semibold text-gray-500 ${cliente && fluxo && nav ? "sm:max-2xl:sr-only sm:max-2xl:focus-within:not-sr-only" : ""} ${cliente && fluxo && !nav ? "max-2xl:max-w-[11rem]" : ""} ${cliente && fluxo ? "max-sm:sr-only" : "max-sm:flex-1"}`} title={cliente?.nome}>
            {!cliente ? "Nenhum cliente selecionado" : celular && fluxo ? cliente.nome : <button title="Visão do cliente" onClick={() => useBlueprint.getState().selecionar({ fluxoId: null, etapaSelecionadaId: null })}>{cliente.nome}</button>}
          </h1>
          {cliente?.exemplo && !fluxo && <SeloExemplo />}
          {cliente && (
            <div className="contents max-sm:hidden">
              <AtalhosCadastro cliente={cliente} />
            </div>
          )}
          <span aria-hidden="true" className="text-gray-500 max-sm:hidden">›</span>
          {cliente && fluxo ? (
            <BarraFluxo cliente={cliente} fluxo={fluxo} abrirAnalise={() => setPedidoAnalise((pedido) => pedido + 1)} />
          ) : (
            <span className="text-sm text-gray-500 max-sm:hidden">{cliente ? "Nenhum fluxo aberto" : ""}</span>
          )}
          {cliente && (
            <MenuCelular
              cliente={cliente}
              fluxo={fluxo}
              salvamento={salvamento}
              textoSalvamento={textoSalvamento}
              abrirAnalise={() => setPedidoAnalise((pedido) => pedido + 1)}
            />
          )}
          <div
            role={salvamento === "erro" || salvamento === "outra-aba" ? "alert" : "status"}
            title={`${textoSalvamento}. ${regraBackup(ultimoBackup, false).titulo}`}
            className={`relative shrink-0 text-xs ${cliente && fluxo ? "" : "ml-auto"} ${salvamento === "erro" || salvamento === "outra-aba" ? "text-red-600 font-semibold max-xl:basis-full max-sm:px-1.5 max-sm:pb-1" : `text-gray-500 ${cliente ? "max-sm:hidden" : ""}`}`}
          >
            {(estadoSalvamento === "salvo" || estadoSalvamento === "pendente") ? (
              <>
                <span aria-hidden="true" className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${estadoSalvamento === "salvo" ? "bg-economia" : "bg-gray-400"}`} />
                {/* Abaixo de 2xl só o ponto de estado (title e leitor de tela mantêm o texto); erros seguem sempre escritos, em linha própria. */}
                <span className="sm:max-2xl:sr-only">{textoSalvamento}</span>
              </>
            ) : textoSalvamento}
            {salvamento === "outra-aba" && dados && (
              <button className="ml-2 underline" onClick={() => baixarJSON("expert-flow-esta-aba.json", gerarBackup(dados.clientes, "tudo"))}>
                Exportar esta aba
              </button>
            )}
          </div>
        </header>

        {(recuperado || falhaCopia) && (
          <div role="status" className="bg-amber-50 px-6 py-2 text-sm text-amber-900">
            {recuperado && <p>Recuperamos seus dados da cópia de emergência. Confira as últimas alterações.</p>}
            {falhaCopia && <p>Não foi possível guardar a cópia de emergência. Confira o salvamento antes de fechar esta aba.</p>}
          </div>
        )}
        <AvisoBackup />
        <ExportarQuarentena />
        {origem === "migrado-v01" && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2 text-sm text-amber-900">
            Seus dados da v0.1 foram migrados para o cliente &quot;{NOME_CLIENTE_MIGRADO}&quot;. O registro original
            continua guardado no navegador.
          </div>
        )}
        {origem === "migrado-v02" && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2 text-sm text-amber-900">
            Seus dados foram atualizados para a v0.3: &quot;Ferramentas&quot; agora se chamam &quot;Sistemas&quot; e as
            etapas viraram atividades (Manual, ou Híbrida se já usavam sistema). Os dados da v0.2 continuam guardados no
            navegador.
          </div>
        )}

        {/* UX-nota: A (esconder com fluxo desenhado, sem gravar nada) em vez de B (manter até dispensar). */}
        {preferenciaLida && boasVindas && !clienteTemFluxoDesenhado(cliente) && <BoasVindas fechar={fecharBoasVindas} />}
        <Onboarding estado={{ ...onboarding, visivel: mostrarOnboarding }} dispensar={() => registrarOnboarding("dispensado")} />

        {/* Workspace: o canvas nunca sai da tela; cadastros abrem num painel lateral por cima. */}
        <div className="relative flex-1 flex min-h-0 overflow-hidden">
          {!cliente && <EstadoVazio tipo="sem-cliente" />}
          {cliente && (
            <div className="flex-1 min-w-0">
              {fluxo ? <WorkflowCanvas key={fluxo.id} pedidoAnalise={pedidoAnalise} /> : cliente.fluxos.length === 0 ? <EstadoVazio tipo="sem-fluxo" /> : <VisaoCliente cliente={cliente} />}
            </div>
          )}
          <PainelCadastro />
        </div>
      </main>
      <DialogosSobDemanda />
      <AvisoHistorico />
      <AvisoDesfazer />
    </div>
  );
}
