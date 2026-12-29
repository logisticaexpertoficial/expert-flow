"use client";

import { Fragment, useEffect, useRef, useState, type KeyboardEvent as TeclaReact, type ReactNode } from "react";
import { ExternalLink, X } from "lucide-react";
import { foco } from "@/lib/foco";
import { usePreferencias } from "@/lib/preferencias";
import { GITHUB, GUIAS } from "@/lib/site";
import { useFocoNoModal } from "./useFocoNoModal";

type Secao = { id: string; titulo: string; /** Arquivo em docs/guias. */ guia?: string; conteudo: ReactNode };

const Itens = ({ itens }: { itens: [string, ReactNode][] }) => (
  <dl className="space-y-3">
    {itens.map(([termo, texto]) => (
      <div key={termo}>
        <dt className="font-medium text-gray-900">{termo}</dt>
        <dd className="mt-0.5">{texto}</dd>
      </div>
    ))}
  </dl>
);

const Passos = ({ itens }: { itens: [string, ReactNode][] }) => (
  <ol className="space-y-3">
    {itens.map(([termo, texto], i) => (
      <li key={termo} className="flex gap-3">
        <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-semibold text-blue-700">{i + 1}</span>
        <span><strong className="font-medium text-gray-900">{termo}.</strong> {texto}</span>
      </li>
    ))}
  </ol>
);

/** Cada linha: o que faz e as combinações equivalentes. No Mac, Cmd vale no lugar de Ctrl. */
const ATALHOS: [string, string[][]][] = [
  ["Buscar atividade ou comando", [["Ctrl", "K"]]],
  ["Desfazer", [["Ctrl", "Z"]]],
  ["Refazer", [["Ctrl", "Shift", "Z"], ["Ctrl", "Y"]]],
  ["Copiar, colar e duplicar a seleção", [["Ctrl", "C"], ["Ctrl", "V"], ["Ctrl", "D"]]],
  ["Excluir o que está selecionado", [["Delete"], ["Backspace"]]],
  ["Selecionar todo o desenho", [["Ctrl", "A"]]],
  ["Conectar dois elementos", [["C"]]],
  ["Mover o desenho", [["Espaço", "arrastar"]]],
  ["Mostrar ou ocultar a navegação", [["["]]],
  ["Mostrar ou ocultar o painel do fluxo", [["]"]]],
  ["Cancelar ou fechar", [["Esc"]]],
];

const SECOES: Secao[] = [
  {
    id: "visao-geral", titulo: "Visão geral", guia: "visao-geral.md",
    conteudo: (
      <Itens itens={[
        ["O que é", "O Expert Flow desenha processos, soma horas e custos por mês e compara o cenário Atual com o Proposto."],
        ["Como tudo se organiza", "Cada cliente tem seus cadastros (Gente, Equipamentos e Sistemas) e seus fluxos. Cada fluxo tem fases, atividades e decisões."],
        ["Atual × Proposto", "O Atual mostra como o trabalho é feito hoje. O Proposto começa como uma cópia, que você edita sem alterar o Atual."],
        ["Onde ficam os dados", "Só neste navegador. Não há cadastro nem servidor."],
      ]} />
    ),
  },
  {
    id: "primeiros-passos", titulo: "Primeiros passos", guia: "primeiros-passos.md",
    conteudo: (
      <Passos itens={[
        ["Comece por um modelo", <>Na navegação, abra <strong>Modelos por área</strong>. Para partir do zero, crie um cliente no seletor de clientes.</>],
        ["Cadastre cargos e sistemas", "Em Gente, informe o custo por hora de cada cargo. Em Sistemas, as mensalidades."],
        ["Desenhe o Atual", "Adicione atividades pela paleta e ligue uma à outra. Em cada atividade, informe cargo, tempo e volume."],
        ["Crie o Proposto", <>Use <strong>Criar proposto</strong> e mude só o que vai melhorar.</>],
        ["Compare", <>Abra <strong>Atual × Proposto</strong> (no celular, <strong>Comparar</strong>) para ver a diferença em horas e em R$.</>],
      ]} />
    ),
  },
  {
    id: "backup", titulo: "Backup e dados", guia: "backup-e-dados.md",
    conteudo: (
      <Itens itens={[
        ["Exportar", <>Na navegação, clique no nome do cliente e em <strong>Exportar tudo (JSON)</strong>. Guarde o arquivo fora deste computador.</>],
        ["Restaurar", <>No mesmo menu, use <strong>Importar backup</strong>. Nada é apagado: um cliente que já existe entra como cópia “(importado)”.</>],
        ["Quando fazer", "Toda semana, e sempre antes de limpar o navegador ou trocar de computador. Limpar os dados do site apaga os clientes e fluxos."],
        ["Outro navegador ou aparelho", "Os dados não se sincronizam. Exporte em um e importe no outro."],
      ]} />
    ),
  },
  {
    id: "relatorio", titulo: "Relatório e compartilhamento", guia: "relatorio-e-compartilhamento.md",
    conteudo: (
      <Itens itens={[
        ["Relatório em PDF", <>Em <strong>Entregar</strong>, clique em <strong>Abrir relatório</strong>. Escolha o modelo e depois <strong>Imprimir / Salvar PDF</strong>.</>],
        ["Modelos de relatório", "Estratégico para a diretoria, Tático com tudo, Operacional sem valores em R$ e Personalizado, em que você escolhe as seções."],
        ["Link só-leitura", <>Também em <strong>Entregar</strong>. Os dados vão dentro do próprio link: quem tiver o link vê o conteúdo, e ele não expira.</>],
        ["Valores em R$", "O link e o arquivo saem sem valores em R$, a menos que você escolha incluir. As premissas vão como estão: confira se citam valores."],
        ["Arquivo .obp", "Use quando o fluxo é grande demais para um link. Quem recebe abre o arquivo na página /compartilhar."],
      ]} />
    ),
  },
  {
    id: "problemas", titulo: "Solução de problemas", guia: "solucao-de-problemas.md",
    conteudo: (
      <Itens itens={[
        ["Meus dados sumiram", "Confira se você está no mesmo navegador e no mesmo endereço de antes, fora da janela anônima. Se tiver um backup, importe-o."],
        ["“Dados alterados em outra aba”", "Há outra aba aberta com o Expert Flow. Exporte esta aba se precisar dela e recarregue a página."],
        ["O link chegou cortado", "Aplicativos de mensagem cortam links longos. Envie o arquivo .obp."],
        ["O arquivo não abre", "O limite é de 20 MB. Backups (.json) entram por Importar backup; arquivos .obp abrem em /compartilhar."],
        ["O total parece baixo", "Procure atividades com o ponto âmbar: falta cargo, tempo, volume ou custo por hora."],
        ["A IA não conecta", "Confira a internet, a chave e o crédito da sua conta no OpenRouter. Sem IA, o resto funciona igual."],
      ]} />
    ),
  },
  {
    id: "atalhos", titulo: "Atalhos de teclado",
    conteudo: (
      <>
        <dl className="divide-y divide-gray-200">
          {ATALHOS.map(([acao, combinacoes]) => (
            <div key={acao} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5 first:pt-0">
              <dt>{acao}</dt>
              <dd className="flex flex-wrap items-center gap-1.5">
                {combinacoes.map((teclas, i) => (
                  <Fragment key={teclas.join()}>
                    {i > 0 && <span className="text-xs text-gray-600">ou</span>}
                    <span className="flex items-center gap-1">
                      {teclas.map((t) => <kbd key={t} className="rounded-md border border-gray-300 bg-gray-50 px-1.5 py-0.5 text-xs text-gray-800">{t}</kbd>)}
                    </span>
                  </Fragment>
                ))}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-gray-600">No Mac, use Cmd no lugar de Ctrl. Os atalhos não agem enquanto você digita em um campo.</p>
      </>
    ),
  },
];

/** Ajuda dentro do app: resumo em seis abas, com atalho para o guia completo. No celular, folha inferior. */
export default function AjudaGuiasDialog() {
  const abrirAjuda = usePreferencias((s) => s.abrirAjuda);
  const [ativa, setAtiva] = useState(SECOES[0].id);
  const caixa = useRef<HTMLDivElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  const abaInicial = useRef<HTMLButtonElement>(null);
  const secao = SECOES.find((s) => s.id === ativa)!;
  useFocoNoModal(caixa, true, abaInicial);
  useEffect(() => {
    // Na captura: o mesmo Esc não fecha também a navegação ou um painel que esteja por baixo.
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      abrirAjuda(false);
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [abrirAjuda]);
  useEffect(() => { painel.current?.scrollTo(0, 0); }, [ativa]);

  const navegar = (e: TeclaReact) => {
    const i = SECOES.findIndex((s) => s.id === ativa);
    const n = SECOES.length;
    const destino = { ArrowDown: (i + 1) % n, ArrowRight: (i + 1) % n, ArrowUp: (i - 1 + n) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    setAtiva(SECOES[destino].id);
    document.getElementById(`aba-ajuda-${SECOES[destino].id}`)?.focus();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4 max-sm:items-end max-sm:p-0" onClick={(e) => e.target === e.currentTarget && abrirAjuda(false)}>
      {/* "nokey": Delete e Backspace aqui dentro não excluem a seleção do desenho. */}
      <div ref={caixa} role="dialog" aria-modal="true" aria-labelledby="titulo-ajuda" tabIndex={-1} data-testid="ajuda-guias"
        onKeyDown={(e) => e.key !== "Tab" && e.stopPropagation()}
        className="nokey flex h-[min(36rem,90dvh)] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl outline-none max-sm:h-[90dvh] max-sm:rounded-b-none">
        <div className="flex shrink-0 items-center border-b py-2 pl-5 pr-3">
          <h2 id="titulo-ajuda" className="mr-auto text-lg font-semibold text-gray-900">Ajuda e guias</h2>
          <button type="button" onClick={() => abrirAjuda(false)} aria-label="Fechar" className={`flex h-9 w-9 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 max-sm:h-11 max-sm:w-11 ${foco}`}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 max-sm:flex-col">
          <div role="tablist" aria-label="Seções da ajuda" aria-orientation="vertical" onKeyDown={navegar}
            className="shrink-0 border-gray-200 p-2 max-sm:grid max-sm:grid-cols-2 max-sm:gap-1 max-sm:border-b sm:w-56 sm:space-y-0.5 sm:border-r">
            {SECOES.map((s, i) => (
              <button key={s.id} ref={i === 0 ? abaInicial : undefined} type="button" role="tab" id={`aba-ajuda-${s.id}`} aria-selected={s.id === ativa} aria-controls="painel-ajuda"
                tabIndex={s.id === ativa ? 0 : -1} onClick={() => setAtiva(s.id)}
                className={`w-full rounded-md px-3 py-2 text-left text-sm max-sm:min-h-11 max-sm:px-2 max-sm:py-1 ${foco} ${s.id === ativa ? "bg-blue-50 font-medium text-blue-700" : "text-gray-700 hover:bg-gray-100"}`}>
                {s.titulo}
              </button>
            ))}
          </div>
          <div ref={painel} role="tabpanel" id="painel-ajuda" aria-labelledby={`aba-ajuda-${ativa}`} tabIndex={0}
            className={`min-h-0 min-w-0 flex-1 overflow-y-auto p-5 text-sm leading-relaxed text-gray-700 max-sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))] focus-visible:ring-inset ${foco}`}>
            <h3 className="mb-4 text-base font-semibold text-gray-900">{secao.titulo}</h3>
            {secao.conteudo}
            <a href={secao.guia ? `${GITHUB}/blob/main/docs/guias/${secao.guia}` : GUIAS} target="_blank" rel="noreferrer"
              className={`mt-5 inline-flex items-center gap-1.5 rounded-md font-medium text-blue-700 hover:underline max-sm:min-h-11 ${foco}`}>
              {secao.guia ? "Ler o guia completo" : "Ver todos os guias"} <ExternalLink size={14} aria-hidden="true" />
              <span className="sr-only">(abre em nova aba)</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
