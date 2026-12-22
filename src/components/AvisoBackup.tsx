"use client";
import { useEffect, useState } from "react";
import { useBlueprint } from "@/lib/store";
import { CHAVE_ULTIMO_BACKUP, lerRegistro } from "@/lib/storage";
import { regraBackup } from "@/lib/lembreteBackup";
import { exportarBackupGeral } from "./exportarBackup";

export function useUltimoBackup() {
  const [ultimo, setUltimo] = useState<unknown>();
  useEffect(() => {
    const ler = () => { void lerRegistro(CHAVE_ULTIMO_BACKUP).then(setUltimo).catch(() => {}); };
    ler(); window.addEventListener("backup-exportado", ler);
    return () => window.removeEventListener("backup-exportado", ler);
  }, []);
  return ultimo;
}
export default function AvisoBackup() {
  const ultimo = useUltimoBackup();
  const alterado = useBlueprint((s) => s.houveAlteracoes);
  const persistencia = useBlueprint((s) => s.persistencia);
  const [dispensado, setDispensado] = useState(false);
  const [persistenciaVista, setPersistenciaVista] = useState(() => {
    try { return localStorage.getItem("opsbp:persistencia-avisada:v1") === "sim"; }
    catch { return false; }
  });
  const backup = regraBackup(ultimo, alterado).avisar && !dispensado;
  const persistenciaPendente = persistencia !== undefined && persistencia !== true && !persistenciaVista;
  useEffect(() => {
    if (persistenciaPendente) {
      try { localStorage.setItem("opsbp:persistencia-avisada:v1", "sim"); }
      catch { /* Sem armazenamento, o aviso vale uma vez nesta montagem. */ }
    }
  }, [persistenciaPendente]);
  if (!backup && !persistenciaPendente) return null;
  return <aside aria-label="Proteção dos dados" className="border-b bg-amber-50 px-3 py-1 text-xs text-amber-950 max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-x-3">
    {backup && <span data-testid="aviso-backup">Exporte um backup para proteger suas alterações. </span>}
    {backup && <button type="button" className="mr-3 font-medium underline" onClick={exportarBackupGeral}>Exportar agora</button>}
    {persistenciaPendente && <span className={backup ? "max-sm:hidden" : ""}>O navegador não confirmou armazenamento persistente. Mantenha um backup. </span>}
    <button className="underline" onClick={() => { setDispensado(true); setPersistenciaVista(true); }}>Dispensar aviso</button>
  </aside>;
}
