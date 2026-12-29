"use client";

// Trechos da landing que precisam do idioma em atributos ou dados; o resto da página segue no servidor.
import { ArrowRight, Github } from "lucide-react";
import { useI18n } from "@/components/IdiomaProvider";
import { foco } from "@/lib/foco";
import { textoModelo } from "@/lib/i18n/modelosEn";
import { modelo, type IdModelo } from "@/lib/modelos";
import { GITHUB } from "@/lib/site";

const ANCORAS = [
  ["#como-funciona", "landing.ancora.como"],
  ["#modelos", "landing.ancora.modelos"],
  ["#privacidade", "landing.ancora.privacidade"],
] as const;
const linkTexto = `rounded-md text-gray-700 hover:text-gray-900 hover:underline ${foco}`;

export function NavSecoes() {
  const { t } = useI18n();
  return (
    <nav aria-label={t("landing.nav")} className="flex gap-6 text-sm max-md:flex-1 max-md:justify-between max-md:gap-2 md:gap-4 lg:gap-6 max-[389px]:text-xs">
      {ANCORAS.map(([href, chave]) => <a key={href} href={href} className={`${linkTexto} max-md:inline-flex max-md:min-h-11 max-md:items-center`}>{t(chave)}</a>)}
    </nav>
  );
}

export function LinkGitHub() {
  const { t } = useI18n();
  return (
    <a href={GITHUB} target="_blank" rel="noreferrer" aria-label={t("landing.github")} className={`hidden h-11 w-11 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 md:flex ${foco}`}>
      <Github size={18} aria-hidden="true" />
    </a>
  );
}

export function CartaoModelo({ id }: { id: IdModelo }) {
  const { t, idioma } = useI18n();
  const m = textoModelo(modelo(id), idioma);
  return (
    <>
      <span className="text-xs font-medium text-gray-600">{m.frente ?? m.area}</span>
      <span className="mt-1 text-destaque font-semibold text-gray-900">{m.nome}</span>
      <span className="mt-2 text-sm leading-relaxed text-gray-600">{m.descricao}</span>
      <span className="mt-auto flex items-center gap-1 pt-4 text-sm font-medium text-blue-700">
        {t("landing.modelos.abrir")} <ArrowRight size={14} aria-hidden="true" />
      </span>
    </>
  );
}
