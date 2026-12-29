"use client";

import { useI18n } from "./IdiomaProvider";

export default function SeloExemplo() {
  const { t } = useI18n();
  return <span className="inline-flex shrink-0 rounded-md border border-gray-300 bg-gray-50 px-1.5 py-0.5 text-xs font-medium text-gray-600">{t("previa.exemplo")}</span>;
}
