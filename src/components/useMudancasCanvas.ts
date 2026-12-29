"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  applyEdgeChanges,
  applyNodeChanges,
  updateEdge,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from "reactflow";

import { useBlueprint } from "@/lib/store";
import { plural } from "@/lib/formato";
import { t as tr } from "@/lib/i18n";
import { avisarExclusao } from "./AvisoDesfazer";
import { tamanhoNo, tipoDoNo } from "@/lib/elementos";
import { validarReconexao } from "@/lib/conectar";
import { ligacoesParaReligar } from "@/lib/religar";
import { ALTURA_FASE_RECOLHIDA, ocultosPorFasesRecolhidas } from "@/lib/fases";
import { recolhidasDoFluxo, useFasesRecolhidas } from "@/lib/fasesRecolhidas";
import { classificarMudancas, moverConteudo } from "@/lib/raias";
import { comGesto, opcoesDasMudancas, semSoltarVazio } from "@/lib/historico";
import type { Aresta, EtapaData, EtapaNode } from "@/lib/tipos";
import type { Cenario, Fluxo } from "@/lib/tipos";

/**
 * Nós como o React Flow desenha: fase (raia) sempre no fundo e arrastável só pelo cabeçalho;
 * fase recolhida vira só o cabeçalho e o que está dentro dela fica oculto (só apresentação).
 */
function nosVisiveis(cenario: { nodes: EtapaNode[]; edges: Aresta[] }, recolhidas: ReadonlySet<string>): EtapaNode[] {
  const ocultos = ocultosPorFasesRecolhidas(cenario, recolhidas);
  return cenario.nodes.map((n) => {
    if (ocultos.has(n.id)) return { ...n, hidden: true };
    // Os conectores destacados ficam acima das fases, mas abaixo dos cards (inclusive sua área de clique).
    if (tipoDoNo(n) !== "raia") return typeof n.zIndex === "number" && n.zIndex >= 2 ? n : { ...n, zIndex: 2 };
    const base = n.zIndex !== -1 || n.dragHandle !== ".raia-pega" ? { ...n, zIndex: -1, dragHandle: ".raia-pega" } : n;
    if (!recolhidas.has(n.id)) return base;
    return { ...base, style: { ...((base.style as object | undefined) ?? {}), width: tamanhoNo(n).largura, height: ALTURA_FASE_RECOLHIDA } };
  });
}

const comoNodes = (n: EtapaNode[]) => n as unknown as Node<EtapaData>[];
const comoEtapas = (n: Node<EtapaData>[]) => n as unknown as EtapaNode[];
const comoEdges = (e: Aresta[]) => e as unknown as Edge[];
const comoArestas = (e: Edge[]) => e as unknown as Aresta[];

export function useMudancasCanvas(cenario: Cenario | undefined, fluxo: Fluxo | null | undefined,
  aberto: string, conectando: boolean, origemConexao: string | null) {
  const arestaEmAtualizacao = useRef<string | null>(null);
  const atualizarCenario = useBlueprint((s) => s.atualizarCenarioAberto);
  // Fases recolhidas (preferência do navegador): a moldura vira só o cabeçalho e o conteúdo some do desenho.
  const chavesRecolhidas = useFasesRecolhidas((s) => s.ids);
  const recolhidas = useMemo(() => recolhidasDoFluxo(chavesRecolhidas, fluxo?.id), [chavesRecolhidas, fluxo?.id]);
  const carregarRecolhidas = useFasesRecolhidas((s) => s.carregar);
  useEffect(() => carregarRecolhidas(), [carregarRecolhidas]);
  const recolhidasRef = useRef(recolhidas);
  recolhidasRef.current = recolhidas;

  const [nosTransitorios, setNosTransitorios] = useState<EtapaNode[] | null>(null);
  const transitoriosRef = useRef<EtapaNode[] | null>(null);
  const nosOriginais = useRef(cenario?.nodes ?? []);
  nosOriginais.current = cenario?.nodes ?? [];
  useEffect(() => { transitoriosRef.current = null; setNosTransitorios(null); }, [fluxo?.id, aberto]);
  const nosCanvas = useMemo(() => {
    if (!cenario) return [];
    const nos = comoNodes(nosVisiveis(nosTransitorios ? { ...cenario, nodes: nosTransitorios } : cenario, recolhidas));
    if (!conectando) return nos;
    return nos.map((n) => ({
      ...n,
      draggable: false,
      selectable: false,
      className: [n.className, "nopan", n.id === origemConexao && "origem-conexao"].filter(Boolean).join(" "),
    }));
  }, [cenario, conectando, nosTransitorios, origemConexao, recolhidas]);
  const nosRef = useRef(nosCanvas);
  nosRef.current = nosCanvas;
  const gestoRef = useRef({ n: 0, arrastando: false });
  // Ligações de antes de uma exclusão, guardadas só até o fim da tarefa (o React Flow exclui ligações, depois nós).
  const arestasAntesDaExclusao = useRef<Aresta[] | null>(null);
  const onNodesChange = useCallback(
    (changes: NodeChange[]) =>
    {
      // Fase recolhida: a medida da moldura curta não pode virar o tamanho salvo da fase.
      const r = recolhidasRef.current;
      let uteis = r.size ? changes.filter((ch) => !(ch.type === "dimensions" && r.has(ch.id))) : changes;
      uteis = semSoltarVazio(uteis, !!transitoriosRef.current);
      // Um clique pode reenviar a posição atual junto com a seleção.
      if (!transitoriosRef.current) uteis = uteis.filter((ch) => {
        if (ch.type !== "position" || ch.dragging || !ch.position) return true;
        const atual = nosOriginais.current.find((n) => n.id === ch.id)?.position;
        return atual?.x !== ch.position.x || atual.y !== ch.position.y;
      });
      if (!uteis.length) return;
      // O React Flow mantém a posição transitória. Grava ao soltar, em um passo de desfazer.
      // Raias continuam no caminho existente para levar seu conteúdo durante o gesto.
      if (uteis.every((ch) => ch.type === "position" && ch.dragging === true &&
        nosRef.current.find((n) => n.id === ch.id)?.type !== "raia")) {
        gestoRef.current.arrastando = true;
        const nos = comoEtapas(applyNodeChanges(uteis, comoNodes(transitoriosRef.current ?? nosOriginais.current)));
        transitoriosRef.current = nos;
        setNosTransitorios(nos);
        return;
      }
      if (uteis.some((ch) => ch.type === "position" && ch.dragging === false)) {
        // No React Flow 11 o evento final pode trazer apenas dragging:false, sem posição.
        const pendentes = transitoriosRef.current;
        uteis = uteis.map((ch) => {
          const no = ch.type === "position" ? pendentes?.find((n) => n.id === ch.id) : null;
          return no && ch.type === "position" ? { ...ch, position: ch.position ?? no.position } : ch;
        });
        transitoriosRef.current = null;
        setNosTransitorios(null);
      }
      const op = comGesto(opcoesDasMudancas(uteis), uteis, gestoRef.current);
      const idsExcluidos = uteis.flatMap((ch) => ch.type === "remove" ? [ch.id] : []);
      let religadas = 0;
      atualizarCenario((c) => {
        // O React Flow já tirou as ligações dos excluídos (na mesma tarefa): usa as de antes para religar o caminho.
        const novas = idsExcluidos.length
          ? ligacoesParaReligar({ ...c, edges: arestasAntesDaExclusao.current ?? c.edges }, idsExcluidos)
          : [];
        religadas = novas.length;
        const proximo = {
          ...c,
          nodes: comoEtapas(applyNodeChanges(uteis, comoNodes(c.nodes))),
          edges: novas.length ? [...c.edges, ...novas] : c.edges,
        };
        // Selecionar ou medir não deve reatribuir cargos e sistemas das fases.
        return op.historico === false ? proximo : moverConteudo(c, proximo, classificarMudancas(uteis));
      }, op);
      const excluidos = uteis.filter((ch) => ch.type === "remove").length;
      // O React Flow exclui as ligações na mesma tarefa: o aviso espera, para o Desfazer trazer tudo de volta.
      if (excluidos) setTimeout(() => avisarExclusao(plural(excluidos, tr("exclusao.elemento"), tr("exclusao.elementos")) +
        (religadas ? tr("exclusao.religadas", { lista: plural(religadas, tr("exclusao.ligacao"), tr("exclusao.ligacoes")) }) : "")), 0);
    },
    [atualizarCenario],
  );
  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) =>
      atualizarCenario((c) => {
        if (changes.some((ch) => ch.type === "remove") && !arestasAntesDaExclusao.current) {
          arestasAntesDaExclusao.current = c.edges;
          setTimeout(() => { arestasAntesDaExclusao.current = null; }, 0);
        }
        return { ...c, edges: comoArestas(applyEdgeChanges(changes, comoEdges(c.edges))) };
      }, comGesto(opcoesDasMudancas(changes), changes, gestoRef.current)),
    [atualizarCenario],
  );
  const aoAtualizarAresta = useCallback((aresta: Edge, proposta: Connection) => {
    if (arestaEmAtualizacao.current !== aresta.id) return;
    atualizarCenario((c) => {
      const atualizacao = validarReconexao(c, aresta.id, proposta);
      if (!atualizacao) return c;
      // Usa a aresta salva, sem as propriedades transitórias de exibição.
      const [antiga] = comoEdges([atualizacao.aresta]);
      const [nova] = comoArestas(updateEdge(antiga, atualizacao.conexao, [antiga], { shouldReplaceId: false }));
      return { ...c, edges: c.edges.map((e) => e.id === antiga.id ? nova : e) };
    });
  }, [atualizarCenario]);

  return { nosCanvas, nosOriginais, recolhidas, arestaEmAtualizacao, onNodesChange, onEdgesChange, aoAtualizarAresta };
}
