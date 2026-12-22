"use client";

import { foco } from "@/lib/foco";
import { arquivoExcedeLimite, ERRO_TAMANHO, AVISO_TEXTOS } from "@/lib/limitesEntrada";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronsUpDown, Copy, Download, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { avisoVersaoBackup, gerarBackup, lerBackup, mesclarClientes, nomeArquivoBackup } from "@/lib/backup";
import { registrarBackup } from "@/lib/lembreteBackup";
import { baixarJSON } from "@/lib/download";
import { plural } from "@/lib/formato";
import { criarCliente, duplicarCliente } from "@/lib/operacoes";
import { estadoSetup } from "@/lib/setup";
import { useBlueprint } from "@/lib/store";
import type { Cliente } from "@/lib/tipos";
import { avisarExclusao } from "./AvisoDesfazer";
import { useDialogo } from "./Dialogo";
import MenuMais from "./MenuMais";

const NENHUM: Cliente[] = [];
const haModal = () => document.querySelector("[aria-modal=true]") !== null;

export const iniciais = (nome: string) =>
  nome.replace(/^\[[^\]]+\]\s*/, "").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || "?";

/**
 * Seletor de cliente (padrão "workspace switcher"): troca, cria, renomeia, duplica, exporta e exclui
 * clientes num menu compacto — sem uma tela de clientes. Backup geral também mora aqui.
 */
export default function SeletorCliente() {
  const { pedirTexto, confirmar } = useDialogo();
  const clientes = useBlueprint((s) => s.dados?.clientes ?? NENHUM);
  const clienteId = useBlueprint((s) => s.clienteId);
  const selecionar = useBlueprint((s) => s.selecionar);
  const definirClientes = useBlueprint((s) => s.definirClientes);
  const atualizarCliente = useBlueprint((s) => s.atualizarCliente);
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const gatilho = useRef<HTMLButtonElement>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const ativo = clientes.find((c) => c.id === clienteId);
  const setup = ativo ? estadoSetup(ativo) : null;

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Element | null;
      if (!alvo || haModal() || raiz.current?.contains(alvo)) return;
      setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || haModal()) return;
      e.stopPropagation();
      setAberto(false);
      gatilho.current?.focus();
    };
    document.addEventListener("pointerdown", fora, true);
    window.addEventListener("keydown", tecla, true);
    return () => {
      document.removeEventListener("pointerdown", fora, true);
      window.removeEventListener("keydown", tecla, true);
    };
  }, [aberto]);

  const abrir = (c: Cliente) => {
    selecionar({ clienteId: c.id, fluxoId: c.fluxos[0]?.id ?? null, etapaSelecionadaId: null });
    setAberto(false);
  };
  const novo = async () => {
    const nome = (await pedirTexto("Nome do cliente:"))?.trim();
    if (!nome) return;
    const c = criarCliente(nome);
    definirClientes((cs) => [...cs, c]);
    abrir(c);
  };
  const renomear = async (c: Cliente) => {
    const nome = (await pedirTexto("Novo nome do cliente:", c.nome))?.trim();
    if (nome) atualizarCliente(c.id, (x) => ({ ...x, nome }));
  };
  const duplicar = (c: Cliente) => {
    const copia = duplicarCliente(c);
    definirClientes((cs) => [...cs, copia]);
    abrir(copia);
  };
  const excluir = async (c: Cliente) => {
    const ok = await confirmar(
      `Excluir o cliente "${c.nome}" com ${plural(c.fluxos.length, "fluxo", "fluxos")}?\n\nVocê pode desfazer logo em seguida (Ctrl+Z). Dica: exporte um backup antes.`,
    );
    if (!ok) return;
    const restantes = clientes.filter((x) => x.id !== c.id);
    definirClientes(() => restantes);
    if (clienteId === c.id) {
      const prox = restantes[0];
      selecionar({ clienteId: prox?.id ?? null, fluxoId: prox?.fluxos[0]?.id ?? null, etapaSelecionadaId: null });
    }
    avisarExclusao(`Cliente “${c.nome}” excluído`);
  };
  const exportarTudo = () => { baixarJSON(nomeArquivoBackup("tudo"), gerarBackup(clientes, "tudo")); void registrarBackup(); };
  const exportarCliente = (c: Cliente) => { baixarJSON(nomeArquivoBackup("cliente", c.nome), gerarBackup([c], "cliente")); void registrarBackup(); };
  const importar = async (file: File) => {
    if (arquivoExcedeLimite(file)) { await confirmar(ERRO_TAMANHO, false); return; }
    const texto = await file.text();
    const r = lerBackup(texto);
    if (!r.ok) {
      const extra = r.erros.length > 8 ? `\n… e mais ${plural(r.erros.length - 8, "erro", "erros")}.` : "";
      await confirmar(`Arquivo inválido, nada foi importado:\n\n${r.erros.slice(0, 8).join("\n")}${extra}`, false);
      return;
    }
    const aviso = avisoVersaoBackup(texto);
    const nomes = r.valor.map((c) => `• ${c.nome} (${plural(c.fluxos.length, "fluxo", "fluxos")})`).join("\n");
    const ok = await confirmar(
      `${AVISO_TEXTOS}\n\n${aviso ? `${aviso}\n\n` : ""}Importar ${plural(r.valor.length, "cliente", "clientes")}?\n\n${nomes}\n\nNada será apagado. Se um cliente já existir, ele entra como cópia "(importado)".`, false,
    );
    if (!ok) return;
    const m = mesclarClientes(clientes, r.valor);
    definirClientes(() => m.clientes);
    await confirmar(`${plural(m.adicionados, "cliente importado", "clientes importados")}${m.comoCopia ? `, ${plural(m.comoCopia, "como cópia", "como cópias")}` : ""}.`, false);
  };

  const acao = `rounded-md p-1 text-gray-500 hover:bg-white hover:text-gray-700 ${foco}`;
  const rodape = `flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-gray-700 hover:bg-gray-100 ${foco}`;

  return (
    <div ref={raiz} className="relative">
      <button
        ref={gatilho}
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        aria-haspopup="true"
        aria-controls="menu-clientes"
        aria-label={ativo ? `Cliente ${ativo.nome} — trocar ou gerenciar clientes` : "Escolher ou criar cliente"}
        className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-gray-100 ${aberto ? "bg-gray-100" : ""} ${foco}`}
      >
        <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-600 text-xs font-semibold text-white">
          {ativo ? iniciais(ativo.nome) : "?"}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-gray-900">{ativo?.nome ?? "Escolher cliente"}</span>
          <span className="block truncate text-micro text-gray-600">
            {plural(clientes.length, "cliente", "clientes")}
          </span>
        </span>
        <ChevronsUpDown size={15} aria-hidden="true" className="shrink-0 text-gray-500" />
      </button>
      {ativo && setup && (
        <p className="px-2 pt-1 text-micro tabular-nums text-gray-600" data-testid="setup-cliente">
          {plural(setup.cargos, "cargo", "cargos")} · {plural(setup.sistemas, "sistema", "sistemas")} · {plural(setup.fluxos, "fluxo", "fluxos")}
        </p>
      )}

      {aberto && (
        <div id="menu-clientes" role="group" aria-label="Clientes" data-testid="menu-clientes"
          className="absolute left-0 top-full z-50 mt-1 w-72 rounded-lg border bg-white p-1.5 shadow-lg">
          <p className="px-2 pb-1 pt-1 text-micro font-semibold uppercase tracking-wide text-gray-600">Clientes</p>
          <ul className="max-h-72 space-y-0.5 overflow-auto">
            {clientes.length === 0 && <li className="px-2 py-1.5 text-sm text-gray-500">Nenhum cliente ainda.</li>}
            {clientes.map((c) => {
              const atual = c.id === clienteId;
              return (
                <li key={c.id} className={`group flex items-center gap-1 rounded-md pr-1 ${atual ? "bg-blue-50" : "hover:bg-gray-50"}`}>
                  <button onClick={() => abrir(c)} aria-current={atual ? "true" : undefined} title={c.nome}
                    className={`flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${foco}`}>
                    <span className="flex w-4 shrink-0 justify-center text-blue-600">{atual && <Check size={14} aria-hidden="true" />}</span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate ${atual ? "font-semibold text-blue-800" : "text-gray-800"}`}>{c.nome}</span>
                      <span className="block text-micro text-gray-600">{plural(c.fluxos.length, "fluxo", "fluxos")}</span>
                    </span>
                  </button>
                  <span className={`flex shrink-0 items-center ${atual ? "" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"}`}>
                    <button onClick={() => renomear(c)} title="Renomear" aria-label={`Renomear cliente ${c.nome}`} className={acao}><Pencil size={13} aria-hidden="true" /></button>
                    <button onClick={() => duplicar(c)} title="Duplicar" aria-label={`Duplicar cliente ${c.nome}`} className={acao}><Copy size={13} aria-hidden="true" /></button>
                    <button onClick={() => exportarCliente(c)} title="Exportar backup deste cliente" aria-label={`Exportar backup do cliente ${c.nome}`} className={acao}><Download size={13} aria-hidden="true" /></button>
                    <MenuMais rotulo={`Mais ações do cliente ${c.nome}`} tamanho={13} classeBotao={acao}
                      itens={[{ rotulo: "Excluir cliente", icone: Trash2, perigo: true, onClick: () => excluir(c) }]} />
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mt-1 space-y-0.5 border-t pt-1">
            <button onClick={novo} title="Novo cliente" aria-label="Novo cliente" className={`${rodape} text-blue-700`}>
              <Plus size={15} aria-hidden="true" /> Novo cliente
            </button>
            <button onClick={exportarTudo} className={rodape}><Download size={14} aria-hidden="true" /> Exportar tudo (JSON)</button>
            <button onClick={() => arquivo.current?.click()} className={rodape}><Upload size={14} aria-hidden="true" /> Importar backup</button>
          </div>
        </div>
      )}
      <input ref={arquivo} type="file" accept="application/json,.json" aria-label="Arquivo de backup" className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void importar(f);
        }} />
    </div>
  );
}
