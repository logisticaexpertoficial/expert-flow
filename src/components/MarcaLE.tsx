// Marca oficial LogisticaExpert (wordmark 1516×346, fundo transparente).
// Arquivo em public/marca/logo-le-oficial.png — md5 43cf00cca2ce44d9ced1db188cec5e0b; não editar, só substituir pelo oficial.
export const LOGO_LE_SRC = "/marca/logo-le-oficial.png";
const PROPORCAO = 1516 / 346;

/** Wordmark LE em altura fixa; a largura sai da proporção para não "pular" o layout ao carregar. */
export default function MarcaLE({ altura = 24, className = "" }: { altura?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={LOGO_LE_SRC}
      alt="LogisticaExpert"
      width={Math.round(altura * PROPORCAO)}
      height={altura}
      data-testid="marca-le"
      className={`block select-none ${className}`}
      draggable={false}
    />
  );
}
