"use client";

import { useEffect, useState } from "react";
import { CONSULTA_CELULAR, ehCelular } from "@/lib/preferencias";

/** `ehCelular()` que acompanha a mudança de largura (girar o aparelho, redimensionar a janela). */
export function useCelular(): boolean {
  const [celular, setCelular] = useState(ehCelular);
  useEffect(() => {
    const consulta = window.matchMedia(CONSULTA_CELULAR);
    const mudar = () => setCelular(consulta.matches);
    mudar();
    consulta.addEventListener("change", mudar);
    return () => consulta.removeEventListener("change", mudar);
  }, []);
  return celular;
}
