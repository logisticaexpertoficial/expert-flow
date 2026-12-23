"use client";

import { MAX_NOME } from "@/lib/limitesEntrada";
import { useLayoutEffect, useRef } from "react";
import { useBlueprint } from "@/lib/store";

export function NomeInline({ id, nome, fechar, rotulo }: { id: string; nome: string; fechar: () => void; rotulo: string }) {
  const campo = useRef<HTMLInputElement>(null);
  const encerrado = useRef(false);
  useLayoutEffect(() => {
    campo.current?.focus({ preventScroll: true });
    campo.current?.select();
  }, []);
  const concluir = (salvar: boolean) => {
    if (encerrado.current) return;
    encerrado.current = true;
    const label = campo.current?.value.trim();
    if (salvar && label && label !== nome) {
      const { atualizarCenarioAberto: atualizar } = useBlueprint.getState();
      atualizar((c) => ({
        ...c,
        nodes: c.nodes.map((n) => n.id === id ? { ...n, data: { ...n.data, label } } : n),
      }));
    }
    const no = campo.current?.closest<HTMLElement>(".react-flow__node");
    if (document.activeElement === campo.current) no?.focus({ preventScroll: true });
    fechar();
  };
  return (
    <input autoComplete="off"
      ref={campo}
      aria-label={rotulo}
      defaultValue={nome}
      maxLength={MAX_NOME}
      className="nodrag nopan w-full min-w-0 rounded-md border border-blue-500 bg-white px-1 [font-size:inherit] text-gray-900 outline-blue-500"
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onBlur={() => concluir(true)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing || (e.key !== "Enter" && e.key !== "Escape")) return;
        e.preventDefault();
        concluir(e.key === "Enter");
      }}
    />
  );
}
