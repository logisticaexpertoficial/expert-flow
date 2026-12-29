"use client";

import dynamic from "next/dynamic";
import { useIA } from "@/lib/ia/estado";
import { usePreferencias } from "@/lib/preferencias";
import { T } from "./IdiomaProvider";

export const carregarModelos = () => import("./ModelosDialog");
export const carregarRascunho = () => import("./RascunhoDialog");
function Carregando() {
  return <div role="status" className="fixed bottom-4 right-4 z-[70] rounded-md bg-white px-3 py-2 text-sm text-gray-600 shadow"><T k="comum.abrindo" /></div>;
}
const Modelos = dynamic(carregarModelos, { ssr: false, loading: Carregando });
const CriarProposto = dynamic(() => import("./CriarPropostoDialog"), { ssr: false, loading: Carregando });
const Rascunho = dynamic(carregarRascunho, { ssr: false, loading: Carregando });
const ConectarIA = dynamic(() => import("./ConectarIADialog"), { ssr: false, loading: Carregando });
const AjudaGuias = dynamic(() => import("./AjudaGuiasDialog"), { ssr: false, loading: Carregando });

export default function DialogosSobDemanda() {
  const modelos = usePreferencias((s) => s.modelosAbertos);
  const rascunho = usePreferencias((s) => s.rascunhoAberto);
  const criarProposto = usePreferencias((s) => s.criarPropostoAberto);
  const ajuda = usePreferencias((s) => s.ajudaAberta);
  const conectarIA = useIA((s) => s.janela);
  return <>{modelos && <Modelos />}{rascunho && <Rascunho />}{criarProposto && <CriarProposto />}{conectarIA && <ConectarIA />}{ajuda && <AjudaGuias />}</>;
}
