// A história do produto em 3 passos (boas-vindas e estados vazios usam o mesmo texto).
import { t } from "../lib/i18n/index.ts";

export const HISTORIA = [
  { get titulo() { return t("historia.1.titulo"); }, get texto() { return t("historia.1.texto"); } },
  { get titulo() { return t("historia.2.titulo"); }, get texto() { return t("historia.2.texto"); } },
  { get titulo() { return t("historia.3.titulo"); }, get texto() { return t("historia.3.texto"); } },
];
