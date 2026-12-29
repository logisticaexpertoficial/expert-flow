"use client";

import { layoutDesenho } from "@/lib/desenho";
import { blocosA4 } from "@/lib/recortesDesenho";
import type { Cenario, Cliente } from "@/lib/tipos";
import DesenhoFluxo from "./DesenhoFluxo";
import { useI18n } from "./IdiomaProvider";

/** Relatório: repete um fluxo largo em partes ampliadas, para o texto ser legível no papel. */
export default function DetalheDesenho({ cenario, cliente, semCustos = false }: { cenario: Cenario; cliente: Cliente; semCustos?: boolean }) {
  const { t } = useI18n();
  const desenho = layoutDesenho(cenario, cliente.cargos, !semCustos);
  const { formas, largura, altura } = desenho;
  const partes = blocosA4(formas, largura, altura, desenho.ligacoes);
  if (!partes.length) return null;
  return (
    <div data-testid="detalhe-desenho" className="detalhes-fluxo mt-6 space-y-4">
      {partes.map((p, i) => {
        const rotulo = t("desenho.detalhe", { n: i + 1, total: partes.length });
        return (
          <figure key={i} className="break-inside-avoid">
            <figcaption className="mb-1 text-xs font-medium text-slate-600">{rotulo}</figcaption>
            <DesenhoFluxo desenho={desenho} cenario={cenario} cliente={cliente} semCustos={semCustos} recorte={{ ...p, rotulo }} />
          </figure>
        );
      })}
    </div>
  );
}
