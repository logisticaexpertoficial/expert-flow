"use client";
import { carregarRascunho } from "./DialogosSobDemanda";
import { carregarModelos } from "./DialogosSobDemanda";

import { FileText, LayoutTemplate, Plus } from "lucide-react";
import { HISTORIA } from "./historia";
import { useDialogo } from "./Dialogo";
import { criarCliente } from "@/lib/operacoes";
import { criarFluxoComEsqueleto } from "@/lib/fluxoInicial";
import { usePreferencias } from "@/lib/preferencias";
import { useBlueprint, useClienteAtual } from "@/lib/store";

/** Sem cliente ou sem fluxo: a história em 3 passos + começar por modelo ou em branco. */
export default function EstadoVazio({ tipo }: { tipo: "sem-cliente" | "sem-fluxo" }) {
  const { pedirTexto } = useDialogo();
  const abrirModelos = usePreferencias((s) => s.abrirModelos);
  const abrirRascunho = usePreferencias((s) => s.abrirRascunho);
  const definirClientes = useBlueprint((s) => s.definirClientes);
  const atualizarCliente = useBlueprint((s) => s.atualizarCliente);
  const selecionar = useBlueprint((s) => s.selecionar);
  const cliente = useClienteAtual();

  const emBranco = async () => {
    if (tipo === "sem-cliente") {
      const nome = (await pedirTexto("Nome do cliente:"))?.trim();
      if (!nome) return;
      const c = criarCliente(nome);
      definirClientes((cs) => [...cs, c]);
      selecionar({ clienteId: c.id, fluxoId: null, cadastro: "gente", etapaSelecionadaId: null });
      return;
    }
    if (!cliente) return;
    const nome = (await pedirTexto("Nome do fluxo:"))?.trim();
    if (!nome) return;
    const f = criarFluxoComEsqueleto(nome);
    atualizarCliente(cliente.id, (c) => ({ ...c, fluxos: [...c.fluxos, f] }));
    selecionar({ fluxoId: f.id, cenario: "atual", visao: "desenho", etapaSelecionadaId: null });
  };

  return (
    <div data-testid={`estado-vazio-${tipo}`} className="flex h-full w-full items-center justify-center p-8">
      <div className="max-w-lg text-center">
        <h2 className="text-lg font-semibold text-gray-900">
          {tipo === "sem-cliente" ? "Quanto o processo custa hoje — e quanto pode economizar" : "Este cliente ainda não tem fluxos"}
        </h2>
        <ol className="mx-auto mt-4 max-w-md space-y-1.5 text-left text-sm text-gray-600">
          {HISTORIA.map((p, i) => (
            <li key={p.titulo} className="flex gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-semibold text-blue-700">{i + 1}</span>
              <span>
                <strong className="font-medium text-gray-800">{p.titulo}</strong> — {p.texto}
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap justify-center gap-2" data-testid="portas-primeiro-fluxo">
          <button data-testid="porta-zero" onClick={emBranco} className="flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-sm text-white shadow hover:bg-blue-700">
            <Plus size={15} aria-hidden="true" /> {tipo === "sem-cliente" ? "Cliente em branco" : "Desenhar do zero"}
          </button>
          {tipo === "sem-fluxo" && (
            <button data-testid="porta-texto" onMouseEnter={() => { void carregarRascunho(); }} onFocus={() => { void carregarRascunho(); }} onClick={() => abrirRascunho(true)} className="flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <FileText size={15} aria-hidden="true" /> Colar texto
            </button>
          )}
          <button data-testid="porta-modelo" onMouseEnter={() => { void carregarModelos(); }} onFocus={() => { void carregarModelos(); }} onClick={() => abrirModelos(true)} className="flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
            <LayoutTemplate size={15} aria-hidden="true" /> Usar um modelo
          </button>
        </div>
      </div>
    </div>
  );
}
