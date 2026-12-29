"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { foco, focoComRecuo } from "@/lib/foco";
import { useI18n } from "./IdiomaProvider";

const INTERVALO_VERIFICACAO = 60 * 60 * 1000;

/**
 * Registra o service worker (uso offline) e avisa quando há versão nova.
 * Nunca recarrega sozinho: só depois do clique em "Atualizar", para não interromper uma edição.
 */
export default function RegistroSW() {
  const { t } = useI18n();
  const [disponivel, setDisponivel] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const pedido = useRef(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const sw = navigator.serviceWorker;
    let ativo = true;
    let registro: ServiceWorkerRegistration | undefined;
    let ultimaVerificacao = Date.now();
    // Sem controlador é a primeira visita: não existe versão anterior para atualizar.
    let controlada = sw.controller !== null;

    const observar = (novo: ServiceWorker | null) => {
      if (!novo) return;
      const conferir = () => { if (ativo && novo.state === "installed" && sw.controller) setDisponivel(true); };
      novo.addEventListener("statechange", conferir);
      conferir();
    };
    const aoEncontrar = () => observar(registro?.installing ?? null);
    const aoTrocar = () => {
      if (pedido.current) window.location.reload();
      // Outra aba pediu a atualização: aqui só avisa, porque pode haver uma edição em andamento.
      else if (controlada) setDisponivel(true);
      controlada = true;
    };
    const aoVoltar = () => {
      if (document.visibilityState !== "visible" || Date.now() - ultimaVerificacao < INTERVALO_VERIFICACAO) return;
      ultimaVerificacao = Date.now();
      registro?.update().catch(() => undefined);
    };

    sw.addEventListener("controllerchange", aoTrocar);
    document.addEventListener("visibilitychange", aoVoltar);
    sw.register("/sw.js", { updateViaCache: "none" }).then((r) => {
      if (!ativo) return;
      registro = r;
      r.addEventListener("updatefound", aoEncontrar);
      observar(r.waiting);
      observar(r.installing);
    }).catch(() => { /* Sem service worker (ex.: navegação privada) o app funciona normalmente com internet. */ });

    return () => {
      ativo = false;
      sw.removeEventListener("controllerchange", aoTrocar);
      document.removeEventListener("visibilitychange", aoVoltar);
      registro?.removeEventListener("updatefound", aoEncontrar);
    };
  }, []);

  if (!disponivel) return null;

  const atualizar = async () => {
    setAtualizando(true);
    pedido.current = true;
    const registro = await navigator.serviceWorker.getRegistration().catch(() => undefined);
    if (registro?.waiting) registro.waiting.postMessage({ type: "SKIP_WAITING" });
    else window.location.reload(); // A versão nova já foi ativada por outra aba.
  };

  return (
    <div role="status" data-testid="aviso-versao"
      className="fixed bottom-14 right-4 z-[60] flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-lg border bg-white py-2 pl-4 pr-2 text-sm text-gray-700 shadow-lg print:hidden">
      <span>{t("sw.nova")}</span>
      <button type="button" onClick={() => void atualizar()} disabled={atualizando}
        className={`rounded-md bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-700 disabled:opacity-60 ${focoComRecuo}`}>
        {t("sw.atualizar")}
      </button>
      <button type="button" onClick={() => setDisponivel(false)} aria-label={t("sw.fechar")}
        className={`rounded-md p-1.5 text-gray-600 hover:bg-gray-100 ${foco}`}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
