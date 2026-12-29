// Regras de cálculo exibidas no relatório, no idioma ativo. Chamar só durante o render de um componente que usa useI18n.
import { t } from "@/lib/i18n";

export const regraPessoas = () => t("regra.pessoas");
export const regraSistemas = () => t("regra.sistemas");
export const regraEquipamentos = () => t("regra.equipamentos");
export const regraAntiduplicidade = () => t("regra.antiduplicidade");
