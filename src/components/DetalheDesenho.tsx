import { layoutDesenho } from "@/lib/desenho";
import { recortesDoDesenho } from "@/lib/recortesDesenho";
import type { Cenario, Cliente } from "@/lib/tipos";
import DesenhoFluxo from "./DesenhoFluxo";

/** Relatório: repete um fluxo largo em partes ampliadas, para o texto ser legível no papel. */
export default function DetalheDesenho({ cenario, cliente, semCustos = false }: { cenario: Cenario; cliente: Cliente; semCustos?: boolean }) {
  const partes = recortesDoDesenho(layoutDesenho(cenario, cliente.cargos).largura);
  if (!partes.length) return null;
  return (
    <div data-testid="detalhe-desenho" className="mt-6 space-y-4">
      {partes.map((p, i) => (
        <figure key={i} className="break-inside-avoid">
          <figcaption className="mb-1 text-xs font-medium text-slate-600">
            Detalhe {i + 1} de {partes.length} (da esquerda para a direita)
          </figcaption>
          <DesenhoFluxo cenario={cenario} cliente={cliente} semCustos={semCustos} recorte={{ ...p, rotulo: `Detalhe ${i + 1} de ${partes.length}` }} />
        </figure>
      ))}
    </div>
  );
}
