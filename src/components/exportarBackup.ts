import { gerarBackup, nomeArquivoBackup } from "@/lib/backup";
import { baixarJSON } from "@/lib/download";
import { registrarBackup } from "@/lib/lembreteBackup";
import { useBlueprint } from "@/lib/store";

/** Baixa o backup de todos os clientes e registra a data (zera o lembrete). */
export function exportarBackupGeral(): void {
  const clientes = useBlueprint.getState().dados?.clientes;
  if (!clientes) return;
  baixarJSON(nomeArquivoBackup("tudo"), gerarBackup(clientes, "tudo"));
  void registrarBackup();
}
