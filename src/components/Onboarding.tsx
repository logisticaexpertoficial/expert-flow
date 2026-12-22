"use client";

import { Check } from "lucide-react";
import { plural } from "@/lib/formato";
import { estadoOnboarding } from "@/lib/onboarding";
import { useBlueprint } from "@/lib/store";

export default function Onboarding({ estado, dispensar }: {
  estado: ReturnType<typeof estadoOnboarding>;
  dispensar: () => void;
}) {
  const selecionar = useBlueprint((s) => s.selecionar);
  if (!estado.visivel) return null;
  const passos = [
    { texto: "Cadastrar cargos em Gente", cadastro: "gente" },
    { texto: "Cadastrar sistemas", cadastro: "sistemas" },
    { texto: "Desenhar o 1º fluxo", cadastro: null },
  ] as const;

  return (
    <section aria-label="Primeiros passos" data-testid="onboarding" className="shrink-0 border-b border-blue-100 bg-blue-50/50 px-6 py-3 print:hidden">
      <div className="mb-2 flex items-center gap-3 text-xs">
        <h2 className="font-semibold text-gray-700">Primeiros passos</h2>
        <span className="tabular-nums text-gray-500">{plural(estado.concluidos, "passo concluído", "passos concluídos")} de 3</span>
        <button onClick={dispensar} className="ml-auto rounded-md text-gray-500 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">Dispensar</button>
      </div>
      <ol className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {passos.map((passo, i) => (
          <li key={passo.texto}>
            <button onClick={() => selecionar({ cadastro: passo.cadastro, ...(passo.cadastro === null ? { visao: "desenho" as const, etapaSelecionadaId: null } : {}) })}
              title={estado.passos[i] ? "Concluído" : passo.cadastro === null ? "Abra ou crie um fluxo e adicione o primeiro elemento pela paleta." : undefined}
              className="flex items-center gap-2 rounded-md text-sm text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
              <span className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${estado.passos[i] ? "bg-emerald-100 text-economia" : "border border-blue-200 bg-white"}`}>
                {estado.passos[i] ? <Check size={13} aria-hidden="true" /> : i + 1}
              </span>
              <span className="sr-only">{estado.passos[i] ? "Concluído: " : "Pendente: "}</span>
              {passo.texto}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
