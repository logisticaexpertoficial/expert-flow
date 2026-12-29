import { Fragment } from "react";

/** Mostra em negrito os trechos entre ** de um texto do catálogo; o resto sai como está. */
export default function TextoRico({ texto }: { texto: string }) {
  return (
    <>
      {texto.split("**").map((parte, i) => (i % 2 ? <strong key={i}>{parte}</strong> : <Fragment key={i}>{parte}</Fragment>))}
    </>
  );
}
