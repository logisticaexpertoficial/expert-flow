import { INFO_TIPO_ATIVIDADE } from "@/lib/tipoAtividade";
import type { TipoAtividade } from "@/lib/tipos";

export default function IconeTipoAtividade({
  tipo,
  sugerido = false,
  decorativo = false,
  tamanho = 14,
}: {
  tipo: TipoAtividade;
  sugerido?: boolean;
  decorativo?: boolean;
  tamanho?: number;
}) {
  const { icone: Icone, rotulo, cor } = INFO_TIPO_ATIVIDADE[tipo];
  const nome = `Tipo: ${rotulo}${sugerido ? " (sugerido)" : ""}`;
  return (
    <span
      className="inline-flex shrink-0"
      style={{ opacity: sugerido ? 0.65 : undefined }}
      role={decorativo ? undefined : "img"}
      aria-hidden={decorativo || undefined}
      aria-label={decorativo ? undefined : nome}
      title={decorativo ? undefined : nome}
    >
      <Icone size={tamanho} color={cor} aria-hidden="true" />
    </span>
  );
}
