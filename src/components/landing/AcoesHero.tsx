"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useI18n } from "@/components/IdiomaProvider";
import { foco } from "@/lib/foco";
import { haTrabalhoSalvo } from "@/lib/trabalhoSalvo";

const botao = `inline-flex min-h-12 items-center justify-center rounded-md px-5 text-sm font-semibold ${foco}`;
const principal = `${botao} bg-blue-600 text-white shadow-sm hover:bg-blue-700`;
const secundario = `${botao} border border-gray-300 bg-white text-gray-900 hover:bg-gray-100`;

/** Se a leitura do banco não responder, vale a versão de visitante novo. */
const ESPERA_MAXIMA_MS = 1500;

/**
 * Botões do topo. Até saber se há dados salvos ficam invisíveis (sem clique nem foco), já ocupando o
 * espaço final; depois de aparecer, o rótulo não muda mais debaixo do cursor.
 */
export default function AcoesHero() {
  const { t } = useI18n();
  const [salvo, setSalvo] = useState<boolean | null>(null);
  useEffect(() => {
    let ativo = true;
    const limite = new Promise<boolean>((resolve) => setTimeout(resolve, ESPERA_MAXIMA_MS, false));
    void Promise.race([haTrabalhoSalvo(), limite]).then((ha) => { if (ativo) setSalvo(ha); });
    return () => { ativo = false; };
  }, []);

  const explorar = { href: "/app?modelo=expedicao", texto: t("hero.explorar") };
  const zero = { href: "/app?novo=1", texto: t("landing.comecarZero") };
  const [primeiro, segundo] = salvo ? [{ href: "/app", texto: t("hero.continuar") }, explorar] : [explorar, zero];

  return (
    <div className={`mt-8 ${salvo === null ? "invisible" : ""}`} data-testid="acoes-hero">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href={primeiro.href} prefetch={false} className={principal}>{primeiro.texto}</Link>
        <Link href={segundo.href} prefetch={false} className={secundario}>{segundo.texto}</Link>
      </div>
      <p className="mt-3 flex min-h-6 items-center text-sm text-gray-600">
        {salvo ? (
          <Link href={zero.href} prefetch={false} className={`rounded-md font-medium text-blue-700 hover:underline ${foco}`}>{zero.texto}</Link>
        ) : t("hero.nadaInstalar")}
      </p>
    </div>
  );
}
