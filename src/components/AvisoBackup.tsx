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
const CHAVE_DISPENSA = "opsbp:backup-dispensado:v1";

export default function AvisoBackup() {
  const ultimo = useUltimoBackup();
  const alterado = useBlueprint((s) => s.houveAlteracoes);
  const persistencia = useBlueprint((s) => s.persistencia);
  // Reteste de 23/12: "Dispensar" valia só até a próxima montagem do aviso, e a faixa voltava a cada edição.
  // Agora vale para a sessão do navegador (a aba); numa nova sessão, sem backup recente, o lembrete volta.
  const [dispensado, setDispensadoEstado] = useState(() => {
    try { return sessionStorage.getItem(CHAVE_DISPENSA) === "sim"; }
    catch { return false; }
  });
  const setDispensado = (v: boolean) => {
    setDispensadoEstado(v);
    try { if (v) sessionStorage.setItem(CHAVE_DISPENSA, "sim"); } catch { /* sem armazenamento: vale nesta montagem */ }
  };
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
  return <aside aria-label="Proteção dos dados" className="border-b bg-amber-50 px-3 py-1 text-xs text-amber-950 max-sm:flex max-sm:items-center max-sm:gap-x-3 max-sm:py-0">
    <span data-testid={backup ? "aviso-backup" : undefined}>Seus dados ficam só neste navegador. Baixe uma cópia de segurança. </span>
    <button type="button" className="sm:mr-3 max-sm:min-w-min font-medium underline" onClick={() => { exportarBackupGeral(); setPersistenciaVista(true); }}>Exportar agora</button>
    <button type="button" aria-label="Dispensar aviso" className="underline max-sm:ml-auto max-sm:shrink-0" onClick={() => { setDispensado(true); setPersistenciaVista(true); }}>Dispensar<span className="max-sm:hidden"> aviso</span></button>
  </aside>;
}
