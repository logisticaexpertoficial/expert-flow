"use client";

import { useEffect, useRef, useState } from "react";
import { nomeDoElemento } from "@/lib/elementos";
import { useBlueprint, useFluxoAtual } from "@/lib/store";

const VISOES: Record<string, string> = { desenho: "Desenho", tabela: "Tabela", comparativo: "Atual × Proposto" };

/** Região aria-live do desenho: conta ao leitor de tela o que mudou (seleção, criação, remoção, movimento, cenário). */
export default function AnunciosCanvas() {
  const fluxo = useFluxoAtual();
  const nomeCenario = useBlueprint((s) => s.cenario);
  const visao = useBlueprint((s) => s.visao);
  const selecionadaId = useBlueprint((s) => s.etapaSelecionadaId);
  const aberto = fluxo?.proposto && nomeCenario === "proposto" ? "proposto" : "atual";
  const cenario = aberto === "proposto" ? fluxo?.proposto : fluxo?.atual;
  const nos = cenario?.nodes;
  const [texto, setTexto] = useState("");
  const antes = useRef({ aberto, visao, selecionadaId, nos });
  const recente = useRef<string | null>(null);

  useEffect(() => {
    const a = antes.current;
    antes.current = { aberto, visao, selecionadaId, nos };
    if (a.aberto !== aberto) return setTexto(`Cenário ${aberto === "proposto" ? "Proposto" : "Atual"} aberto`);
    if (a.visao !== visao) return setTexto(`Visão: ${VISOES[visao] ?? visao}`);
    if (a.nos !== nos && a.nos && nos) {
      const antigos = new Map(a.nos.map((n) => [n.id, n]));
      const atuais = new Set(nos.map((n) => n.id));
      const criados = nos.filter((n) => !antigos.has(n.id));
      const removidos = a.nos.filter((n) => !atuais.has(n.id));
      if (criados.length) {
        recente.current = criados.length === 1 ? criados[0]!.id : null;
        return setTexto(criados.length === 1 ? `Adicionado: ${nomeDoElemento(criados[0]!)}` : `${criados.length} elementos adicionados`);
      }
      if (removidos.length) return setTexto(removidos.length === 1 ? `Removido: ${nomeDoElemento(removidos[0]!)}` : `${removidos.length} elementos removidos`);
      const movidos = nos.filter((n) => {
        const v = antigos.get(n.id)!;
        return v.position.x !== n.position.x || v.position.y !== n.position.y;
      });
      if (movidos.length) return setTexto(movidos.length === 1 ? `Movido: ${nomeDoElemento(movidos[0]!)}` : `${movidos.length} elementos movidos`);
    }
    if (a.selecionadaId !== selecionadaId) {
      // O elemento recém-criado já nasce selecionado: fica o aviso de criação.
      if (selecionadaId && selecionadaId === recente.current) { recente.current = null; return; }
      const n = nos?.find((x) => x.id === selecionadaId);
      setTexto(n ? `Selecionado: ${nomeDoElemento(n)}` : "Seleção removida");
    }
  }, [aberto, visao, selecionadaId, nos]);

  return <div aria-live="polite" aria-atomic="true" className="sr-only" data-testid="anuncios-canvas">{texto}</div>;
}
