"use client";

import { decomporEconomia } from "@/lib/apresentacaoEconomia";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { useI18n } from "./IdiomaProvider";

export default function DecomposicaoEconomia({ pessoas, total, alinhada }: { pessoas: number; total: number; alinhada?: boolean }) {
  const { t } = useI18n();
  const parcelas = decomporEconomia(pessoas, total);
  const custosCaem = parcelas.custosAdicionados < 0;
  if (alinhada) return (
    <dl data-testid="decomposicao-economia" className="grid grid-cols-[1fr_auto] items-center gap-1 tabular-nums [&_dd]:text-right">
      <dt>{t("decomposicao.pessoas")}</dt><dd>{formatarBRL(parcelas.pessoas / 100)}</dd>
      <dt>{custosCaem ? t("comparativo.economia") : parcelas.custosAdicionados ? t("decomposicao.custoAdicional") : t("decomposicao.variacao")} {t("decomposicao.emSistemas")}</dt><dd>{custosCaem ? "+" : parcelas.custosAdicionados ? "−" : ""} {formatarBRL(Math.abs(parcelas.custosAdicionados) / 100)}</dd>
      <dt className="font-semibold">{t("decomposicao.liquida")}</dt><dd className="font-semibold">{formatarBRL(parcelas.total / 100)}</dd>
    </dl>
  );
  return (
    <p data-testid="decomposicao-economia" className="tabular-nums">
      {t("decomposicao.pessoas")} <strong>{formatarBRL(parcelas.pessoas / 100)}</strong>
      {" "}{custosCaem ? "+" : "−"} {custosCaem ? t("decomposicao.economiaSistemas") : t("decomposicao.custosAdicionados")}{" "}
      <strong>{formatarBRL(Math.abs(parcelas.custosAdicionados) / 100)}</strong>
      {` = ${t("comparativo.economiaTotal")} `}<strong>{formatarBRL(parcelas.total / 100, "mês")}</strong>
    </p>
  );
}
