import { decomporEconomia } from "@/lib/apresentacaoEconomia";
import { formatarBRL } from "@/lib/formato";

export default function DecomposicaoEconomia({ pessoas, total, alinhada }: { pessoas: number; total: number; alinhada?: boolean }) {
  const parcelas = decomporEconomia(pessoas, total);
  const custosCaem = parcelas.custosAdicionados < 0;
  if (alinhada) return (
    <dl data-testid="decomposicao-economia" className="grid grid-cols-[1fr_auto] items-center gap-1 tabular-nums [&_dd]:text-right">
      <dt>Economia em pessoas</dt><dd>{formatarBRL(parcelas.pessoas / 100)}</dd>
      <dt>{custosCaem ? "Economia" : parcelas.custosAdicionados ? "Custo adicional" : "Variação"} em sistemas e equipamentos</dt><dd>{custosCaem ? "+" : parcelas.custosAdicionados ? "−" : ""} {formatarBRL(Math.abs(parcelas.custosAdicionados) / 100)}</dd>
      <dt className="font-semibold">Economia líquida/mês</dt><dd className="font-semibold">{formatarBRL(parcelas.total / 100)}</dd>
    </dl>
  );
  return (
    <p data-testid="decomposicao-economia" className="tabular-nums">
      Economia em pessoas <strong>{formatarBRL(parcelas.pessoas / 100)}</strong>
      {" "}{custosCaem ? "+" : "−"} {custosCaem ? "Economia em sistemas/equipamentos" : "Custos adicionados (sistemas/equipamentos)"}{" "}
      <strong>{formatarBRL(Math.abs(parcelas.custosAdicionados) / 100)}</strong>
      {" = Economia total "}<strong>{formatarBRL(parcelas.total / 100, "mês")}</strong>
    </p>
  );
}
