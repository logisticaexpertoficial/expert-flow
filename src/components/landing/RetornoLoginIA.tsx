"use client";

import { useEffect } from "react";

/**
 * O login da IA volta para /app. Um login iniciado em versão anterior ainda volta para "/":
 * repassa o retorno (query e hash intactos) para o editor, que o conclui.
 */
export default function RetornoLoginIA() {
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (["code", "state", "error"].some((chave) => p.has(chave))) {
      window.location.replace(`/app${window.location.search}${window.location.hash}`);
    }
  }, []);
  return null;
}
