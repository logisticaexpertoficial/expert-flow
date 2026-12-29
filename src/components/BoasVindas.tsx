"use client";

import { X } from "lucide-react";
import { HISTORIA } from "./historia";
import { useBlueprint } from "@/lib/store";
import { useI18n } from "./IdiomaProvider";

export const CHAVE_BOAS_VINDAS = "opsbp:boasvindas:v1";

/** Faixa única de boas-vindas: a história Atual × Proposto em uma linha e o exemplo como ação secundária (a ação principal e "Usar um modelo" ficam no centro da tela, sem repetir aqui). */
export default function BoasVindas({ fechar }: { fechar: () => void }) {
  const { t } = useI18n();
  const clientes = useBlueprint((s) => s.dados?.clientes);
  const selecionar = useBlueprint((s) => s.selecionar);
  const exemplo = clientes?.flatMap((c) => c.fluxos.filter((f) => f.proposto).map((f) => ({ c, f })))[0];

  return (
    <section aria-label={t("boasVindas.titulo")} data-testid="boas-vindas" className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2 border-b border-emerald-100 bg-economia-fundo/60 px-6 py-2.5 text-sm print:hidden">
      <ol className="mr-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-gray-700">
        {HISTORIA.map((p, i) => (
          <li key={p.titulo} className="flex items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs font-semibold text-economia ring-1 ring-emerald-200">{i + 1}</span>
            <strong className="font-medium">{p.titulo}</strong>
            <span className="hidden text-gray-500 2xl:inline">— {p.texto}</span>
          </li>
        ))}
      </ol>
      {exemplo && (
        <button
          onClick={() => {
            selecionar({ clienteId: exemplo.c.id, fluxoId: exemplo.f.id, cadastro: null, etapaSelecionadaId: null });
            fechar();
          }}
          className="rounded-md border border-emerald-300 bg-white px-3 py-1 text-economia-escuro hover:bg-economia-fundo"
        >
          {t("boasVindas.abrirExemplo")}
        </button>
      )}
      <button onClick={fechar} aria-label={t("boasVindas.dispensar")} className="rounded-md p-1 text-gray-500 hover:bg-white hover:text-gray-900">
        <X size={16} aria-hidden="true" />
      </button>
    </section>
  );
}
