import { contarTiposAtividade, formatarContagemTipos } from "@/lib/consolidado";
import { ORDEM_TIPOS_ATIVIDADE } from "@/lib/tipoAtividade";
import type { Cenario, TipoAtividade } from "@/lib/tipos";

type Contagem = ReturnType<typeof contarTiposAtividade>;
type Cenarios = { atual: Cenario; proposto?: Cenario | null };

function LinhaCenario({ nome, contagem, mostrarSugestoes }: { nome: string; contagem: Contagem; mostrarSugestoes: boolean }) {
  return (
    <div className="flex justify-between gap-2">
      <dt>{nome}</dt>
      <dd className="text-right tabular-nums">
        <span className="font-medium">{formatarContagemTipos(contagem.porTipo) || "Sem atividades"}</span>
        {mostrarSugestoes && contagem.sugeridos > 0 && (
          <span className="block text-micro text-gray-600">{contagem.sugeridos} com tipo sugerido</span>
        )}
      </dd>
    </div>
  );
}

export function NotaTiposInferidos({ atual, proposto }: { atual?: Cenario; proposto?: Cenario | null }) {
  if (![atual, proposto].some((cenario) => cenario && contarTiposAtividade(cenario).sugeridos > 0)) return null;
  return <p className="mb-1">Tipos não confirmados pelo consultor foram inferidos pelo modo e pelos sistemas vinculados.</p>;
}

export default function ResumoTiposAtividade({ atual, proposto, mostrarSugestoes = true }: Cenarios & { mostrarSugestoes?: boolean }) {
  const a = contarTiposAtividade(atual);
  const p = proposto ? contarTiposAtividade(proposto) : null;
  const delta = p && Object.fromEntries(
    ORDEM_TIPOS_ATIVIDADE.map((tipo) => [tipo, p.porTipo[tipo] - a.porTipo[tipo]]),
  ) as Record<TipoAtividade, number> | null;
  return (
    <section aria-label="Tipos de atividade" className="break-inside-avoid text-xs text-gray-800">
      <p className="font-medium">Tipos de atividade</p>
      <dl className="mt-1 space-y-1">
        <LinhaCenario nome="Atual" contagem={a} mostrarSugestoes={mostrarSugestoes} />
        {p && <LinhaCenario nome="Proposto" contagem={p} mostrarSugestoes={mostrarSugestoes} />}
        {delta && (
          <div className="flex justify-between gap-2" title="Proposto − Atual">
            <dt>Variação</dt>
            <dd className="text-right font-medium tabular-nums">{formatarContagemTipos(delta, true) || "Sem mudanças"}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
