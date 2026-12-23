"use client";

import { MAX_NOME } from "@/lib/limitesEntrada";
import { useBlueprint } from "@/lib/store";
import { nomesConexao } from "@/lib/conexoes";
import type { Aresta } from "@/lib/tipos";
import type { Cenario } from "@/lib/tipos";

export default function PainelConexao({
  aresta,
  cenario,
  fechar,
  campo,
}: {
  aresta: Aresta;
  cenario: Cenario;
  fechar: () => void;
  campo: React.RefObject<HTMLInputElement | null>;
}) {
  const atualizarCenario = useBlueprint((s) => s.atualizarCenarioAberto);
  return (
    <div className="p-6 space-y-4 text-sm">
      <div>
        <h2 className="font-semibold text-gray-900">Conexão</h2>
        {(() => {
          const { de, para } = nomesConexao(cenario, aresta);
          return (
            <p data-testid="conexao-de-para" className="mt-2 rounded-lg bg-blue-50 p-3 text-xs text-gray-600">
              De <strong className="text-gray-800">{de}</strong> → para{" "}
              <strong className="text-gray-800">{para}</strong>
            </p>
          );
        })()}
      </div>
      <details open className="rounded-lg border p-3">
        <summary className="mb-2 cursor-pointer font-medium focus-visible:ring-2 focus-visible:ring-blue-500">
          Configuração da conexão
        </summary>
        {!aresta.data?.rotulo && (
          <p className="mb-2 text-xs text-gray-500">Sem rótulo. Preencha para identificar esta conexão.</p>
        )}
        <label className="block text-xs font-medium text-gray-700">
          Rótulo
          <input autoComplete="off"
            ref={campo}
            maxLength={MAX_NOME}
            aria-label="Rótulo do conector"
            placeholder="Ex.: SIM, NÃO, aprovado…"
            className="mt-1 w-full rounded-md border px-2 py-1 text-sm font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            value={aresta.data?.rotulo ?? ""}
            onChange={(e) =>
              atualizarCenario((c) => ({
                ...c,
                edges: c.edges.map((a) =>
                  a.id === aresta.id
                    ? {
                        ...a,
                        data: { ...a.data, rotulo: e.target.value },
                      }
                    : a,
                ),
              }))
            }
          />
        </label>
        <label className="flex items-center gap-2 text-xs text-gray-700">
          <input
            type="checkbox"
            checked={aresta.data?.tipo === "retorno"}
            onChange={(e) =>
              atualizarCenario((c) => ({
                ...c,
                edges: c.edges.map((a) =>
                  a.id === aresta.id
                    ? {
                        ...a,
                        data: {
                          ...a.data,
                          tipo: e.target.checked ? "retorno" : "normal",
                        },
                      }
                    : a,
                ),
              }))
            }
          />{" "}
          Retorno (retrabalho) — linha tracejada
        </label>
      </details>
      <button
        type="button"
        onClick={() => {
          atualizarCenario((c) => ({ ...c, edges: c.edges.filter((a) => a.id !== aresta.id) }));
          fechar();
        }}
        className="rounded-md border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        Excluir conexão
      </button>
      <p className="text-xs text-gray-500">Dica: com a conexão selecionada, Delete também exclui.</p>
    </div>
  );
}
