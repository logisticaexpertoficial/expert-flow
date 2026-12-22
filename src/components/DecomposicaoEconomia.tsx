import { decomporEconomia } from "@/lib/apresentacaoEconomia";
import { formatarBRL } from "@/lib/formato";

export default function DecomposicaoEconomia({ pessoas, total }: { pessoas: number; total: number }) {
  const parcelas = decomporEconomia(pessoas, total);
  const custosCaem = parcelas.custosAdicionados < 0;
  return (
    <p data-testid="decomposicao-economia" className="tabular-nums">
      Economia em pessoas <strong>{formatarBRL(parcelas.pessoas / 100)}</strong>
      {" "}{custosCaem ? "+" : "−"} {custosCaem ? "Economia em sistemas/equipamentos" : "Custos adicionados (sistemas/equipamentos)"}{" "}
      <strong>{formatarBRL(Math.abs(parcelas.custosAdicionados) / 100)}</strong>
      {" = Economia total "}<strong>{formatarBRL(parcelas.total / 100, "mês")}</strong>
    </p>
  );
}
