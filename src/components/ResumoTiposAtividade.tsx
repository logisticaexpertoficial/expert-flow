"use client";

import { contarTiposAtividade, formatarContagemTipos } from "@/lib/consolidado";
import { ORDEM_TIPOS_ATIVIDADE } from "@/lib/tipoAtividade";
import type { Cenario, TipoAtividade } from "@/lib/tipos";
import { useI18n } from "./IdiomaProvider";

type Contagem = ReturnType<typeof contarTiposAtividade>;
type Cenarios = { atual: Cenario; proposto?: Cenario | null };

function LinhaCenario({ nome, contagem, mostrarSugestoes }: { nome: string; contagem: Contagem; mostrarSugestoes: boolean }) {
  const { t } = useI18n();
  return (
    <div className="flex justify-between gap-2">
      <dt>{nome}</dt>
      <dd className="text-right tabular-nums">
        <span className="font-medium">{formatarContagemTipos(contagem.porTipo) || t("tipos.semAtividades")}</span>
        {mostrarSugestoes && contagem.sugeridos > 0 && (
          <span className="block text-micro text-gray-600">{contagem.sugeridos} {t("tipos.comSugerido")}</span>
        )}
      </dd>
    </div>
  );
}

export function NotaTiposInferidos({ atual, proposto }: { atual?: Cenario; proposto?: Cenario | null }) {
  const { t } = useI18n();
  if (![atual, proposto].some((cenario) => cenario && contarTiposAtividade(cenario).sugeridos > 0)) return null;
  return <p className="mb-1">{t("tipos.inferidos")}</p>;
}

export default function ResumoTiposAtividade({ atual, proposto, mostrarSugestoes = true }: Cenarios & { mostrarSugestoes?: boolean }) {
  const { t } = useI18n();
  const a = contarTiposAtividade(atual);
  const p = proposto ? contarTiposAtividade(proposto) : null;
  const delta = p && Object.fromEntries(
    ORDEM_TIPOS_ATIVIDADE.map((tipo) => [tipo, p.porTipo[tipo] - a.porTipo[tipo]]),
  ) as Record<TipoAtividade, number> | null;
  return (
    <section aria-label={t("consolidado.tipos")} className="break-inside-avoid text-xs text-gray-800">
      <p className="font-medium">{t("consolidado.tipos")}</p>
      <dl className="mt-1 space-y-1">
        <LinhaCenario nome={t("comum.atual")} contagem={a} mostrarSugestoes={mostrarSugestoes} />
        {p && <LinhaCenario nome={t("comum.proposto")} contagem={p} mostrarSugestoes={mostrarSugestoes} />}
        {delta && (
          <div className="flex justify-between gap-2" title={`${t("comum.proposto")} − ${t("comum.atual")}`}>
            <dt>{t("decomposicao.variacao")}</dt>
            <dd className="text-right font-medium tabular-nums">{formatarContagemTipos(delta, true) || t("tipos.semMudancas")}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
