"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { formatarMoedaParaCampo, formatarParaCampo } from "@/lib/formato";
import { lerCampo } from "@/lib/limitesNumericos";
import { useI18n } from "./IdiomaProvider";

type Props = {
  valor: number | null;
  onChange?: (n: number | null) => void;
  /** Valor válido ao terminar (Enter ou sair do campo), para gravar só no fim da digitação. */
  aoTerminar?: (n: number) => void;
  /** Maior valor aceito (use as constantes de `MAXIMO`). */
  maximo: number;
  /** Se falso, campo vazio vira 0 ao sair do campo. */
  permiteVazio?: boolean;
  className?: string;
  placeholder?: string;
  ariaLabel?: string;
  "data-testid"?: string;
  /** Valor em R$: mostra sempre 2 casas (12,50). */
  moeda?: boolean;
};

/** Tempo (ms) que o aviso fica visível depois que o campo volta ao último valor válido. */
const DURACAO_AVISO = 6000;

/** Borda direita visível para o elemento: a do ancestral que corta o conteúdo ou a da janela. */
function limiteDireito(el: HTMLElement): number {
  for (let pai = el.parentElement; pai; pai = pai.parentElement) {
    if (getComputedStyle(pai).overflowX !== "visible") return Math.min(window.innerWidth, pai.getBoundingClientRect().right);
  }
  return window.innerWidth;
}

/** Mensagem flutuante abaixo do campo; alinha à direita quando não cabe para o outro lado. */
function MensagemCampo({ id, texto }: { id: string; texto: string }) {
  const caixa = useRef<HTMLSpanElement>(null);
  const [aDireita, setADireita] = useState(false);
  useLayoutEffect(() => {
    const el = caixa.current;
    const inicio = el?.parentElement?.getBoundingClientRect().left;
    if (el && inicio !== undefined) setADireita(inicio + el.offsetWidth > limiteDireito(el));
  }, [texto]);
  return (
    <span
      ref={caixa}
      id={id}
      role="alert"
      data-testid="erro-campo-numero"
      className={`absolute top-full z-30 mt-0.5 w-max max-w-[14rem] whitespace-normal rounded-md border border-red-200 bg-white px-2 py-1 text-left text-micro font-normal leading-snug text-red-700 shadow-lg ${aDireita ? "right-0" : "left-0"}`}
    >
      {texto}
    </span>
  );
}

/**
 * Campo numérico pt-BR. Um valor inválido nunca é gravado: enquanto a pessoa digita, o motivo aparece
 * abaixo do campo; ao sair, o texto fica marcado em vermelho com o valor que continua na conta, até a correção.
 */
export default function CampoNumero({ valor, onChange, aoTerminar, maximo, permiteVazio = false, className = "", placeholder, ariaLabel, "data-testid": testId, moeda = false }: Props) {
  const { t } = useI18n();
  const formatar = moeda ? formatarMoedaParaCampo : formatarParaCampo;
  const [texto, setTexto] = useState(formatar(valor));
  const [erro, setErro] = useState<string | null>(null);
  /** Aviso depois de sair do campo com um valor recusado. */
  const [restaurado, setRestaurado] = useState<string | null>(null);
  const idMensagem = useId();

  // Acompanha mudanças feitas fora do campo (ex.: botão "zerar", fase que muda o valor),
  // sem interferir enquanto a pessoa digita um valor vazio ou ainda inválido.
  useEffect(() => {
    if ((!permiteVazio && texto.trim() === "") || erro) return;
    if (lerCampo(texto, Infinity).valor !== valor) setTexto(formatar(valor));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor]);

  useEffect(() => {
    if (!restaurado) return;
    const espera = setTimeout(() => setRestaurado(null), DURACAO_AVISO);
    return () => clearTimeout(espera);
  }, [restaurado]);

  const mensagem = restaurado ?? erro;
  return (
    <span className="relative block">
      <input autoComplete="off"
        type="text"
        inputMode="decimal"
        data-testid={testId}
        value={texto}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-invalid={erro ? true : undefined}
        aria-describedby={mensagem ? idMensagem : undefined}
        onChange={(e) => {
          setTexto(e.target.value);
          setRestaurado(null);
          const lido = lerCampo(e.target.value, maximo);
          setErro(lido.erro);
          if (!lido.erro && (lido.valor !== null || permiteVazio)) onChange?.(lido.valor);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || !aoTerminar) return;
          e.stopPropagation();
          e.currentTarget.blur();
        }}
        onBlur={() => {
          if (erro) {
            // Teste de 23/12: apagar o que a pessoa digitou irritava ("1.040 h" sumia). O texto fica, marcado em
            // vermelho, e a conta continua com o último valor válido até a correção.
            const valido = formatar(valor);
            setRestaurado(valido ? t("campo.continuaValendo", { erro, valor: valido }) : t("campo.naoEntrou", { erro }));
          } else if (texto.trim() === "") {
            if (permiteVazio) return;
            setTexto("0");
            onChange?.(0);
          } else {
            const lido = lerCampo(texto, Infinity).valor;
            setTexto(formatar(lido));
            if (lido !== null) aoTerminar?.(lido);
          }
        }}
        className={`w-full rounded-md border px-2 py-1 ${erro ? "border-red-500 bg-red-50" : ""} ${className}`}
      />
      {mensagem && <MensagemCampo id={idMensagem} texto={mensagem} />}
    </span>
  );
}
