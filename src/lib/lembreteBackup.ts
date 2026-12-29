import { CHAVE_ULTIMO_BACKUP, gravarRegistro } from "./storage.ts";
import { t } from "./i18n/index.ts";

export function regraBackup(ultimo: unknown, alterado: boolean, agora = Date.now()) {
  const data = typeof ultimo === "string" ? Date.parse(ultimo) : NaN;
  const dias = Number.isFinite(data) ? Math.max(0, Math.floor((agora - data) / 86400000)) : null;
  return { titulo: dias === null ? t("backup.ultimoNunca") : t("backup.ultimoDias", { n: dias }), avisar: alterado && (dias === null || dias >= 7) };
}

export async function registrarBackup() {
  if (await gravarRegistro(CHAVE_ULTIMO_BACKUP, new Date().toISOString())) window.dispatchEvent(new Event("backup-exportado"));
}
