import type { Sistema } from "@/lib/tipos";

/** Tamanho em pixels; sem logo, mantém a mesma área com a inicial do nome. */
export default function LogoSistema({ sistema, tamanho = 20, svg = false }: { sistema: Sistema; tamanho?: number; svg?: boolean }) {
  const estilo = { width: tamanho, height: tamanho };
  const inicial = sistema.nome.replace(/^\[TESTE\]\s*/, "").trim().charAt(0).toUpperCase() || "?";
  if (svg) {
    return (
      <g role="img" aria-label={sistema.nome}>
        <title>{sistema.nome}</title>
        <rect width={tamanho} height={tamanho} rx={2} fill={sistema.logo ? "white" : "#e2e8f0"} />
        {sistema.logo ? (
          <image href={sistema.logo} width={tamanho} height={tamanho} preserveAspectRatio="xMidYMid meet" />
        ) : (
          <text x={tamanho / 2} y={tamanho / 2} dy=".35em" textAnchor="middle" fontSize={Math.max(11, tamanho * 0.55)} fontWeight={600} fill="#334155">{inicial}</text>
        )}
      </g>
    );
  }
  if (sistema.logo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={sistema.logo} alt={sistema.nome} title={sistema.nome} style={estilo} className="shrink-0 object-contain rounded-md bg-white" />;
  }
  return (
    <span
      title={sistema.nome}
      style={{ ...estilo, fontSize: Math.max(11, tamanho * 0.55) }}
      className="inline-flex shrink-0 items-center justify-center rounded-md bg-gray-200 text-gray-700 font-semibold leading-none"
    >
      {inicial}
    </span>
  );
}
