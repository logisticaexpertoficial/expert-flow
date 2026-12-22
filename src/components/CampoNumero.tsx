"use client";

import { useEffect, useState } from "react";
import { formatarNumero, lerNumero } from "@/lib/formato";

type Props = {
  valor: number | null;
  onChange: (n: number | null) => void;
  /** Se falso, campo vazio vira 0 ao sair do campo. */
  permiteVazio?: boolean;
  className?: string;
  placeholder?: string;
  ariaLabel?: string;
  "data-testid"?: string;
};

/** Campo numérico que aceita vírgula, permite apagar durante a digitação e ignora negativos. */
export default function CampoNumero({ valor, onChange, permiteVazio = false, className = "", placeholder, ariaLabel, "data-testid": testId }: Props) {
  const [texto, setTexto] = useState(valor === null ? "" : String(valor).replace(".", ","));
  const [erro, setErro] = useState(false);

  // Acompanha mudanças feitas fora do campo (ex.: botão "zerar", raia que muda o valor),
  // sem interferir enquanto a pessoa digita um valor vazio ou ainda inválido.
  useEffect(() => {
    if ((!permiteVazio && texto.trim() === "") || erro) return;
    if (lerNumero(texto) !== valor) setTexto(valor === null ? "" : String(valor).replace(".", ","));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor]);

  return (
    <input
      type="text"
      inputMode="decimal"
      data-testid={testId}
      value={texto}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onChange={(e) => {
        setTexto(e.target.value);
        const n = lerNumero(e.target.value);
        const invalido = (n === null && e.target.value.trim() !== "") || (n !== null && n < 0);
        setErro(invalido);
        if (!invalido && (n !== null || permiteVazio)) onChange(n);
      }}
      onBlur={() => {
        if (texto.trim() === "" && !permiteVazio) {
          setTexto("0");
          setErro(false);
          onChange(0);
        }
      }}
      title={erro ? "Valor inválido (use números positivos, ex.: 85,50)" : valor !== null ? formatarNumero(valor) : ""}
      className={`w-full border rounded-md px-2 py-1 ${erro ? "border-red-500 bg-red-50" : ""} ${className}`}
    />
  );
}
