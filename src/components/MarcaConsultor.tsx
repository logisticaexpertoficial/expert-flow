import { marcaPreenchida, type MarcaConsultor as Marca } from "@/lib/marca";

/** Identidade configurada pelo consultor, com padrão neutro. */
export default function MarcaConsultor({ marca }: { marca?: Marca | null }) {
  if (!marcaPreenchida(marca)) return <span data-testid="marca-neutra" className="text-sm font-semibold text-slate-700">Expert Flow</span>;
  return <span data-testid="marca-consultor" className="flex min-w-0 items-center gap-3">
    {marca.logo && (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={marca.logo} alt={`Logo ${marca.empresa || marca.nome || "do consultor"}`} className="h-8 w-auto max-w-[120px] object-contain" />
    )}
    <span className="text-sm font-semibold text-slate-700">{marca.empresa || marca.nome || marca.contato}</span>
  </span>;
}
