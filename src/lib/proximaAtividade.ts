// UX-28: "+" no card selecionado cria a próxima atividade já ligada, na mesma fase, num só passo.
import { aceitaEntrada, aceitaSaida, criarElemento, HANDLE_ENTRADA_TOPO, novaLigacao, tamanhoNo, tipoDoNo } from "./elementos.ts";
import { ALTURA_CARD_ESTIMADA, escolherFase, haEspacoPara, posicaoLivre, tamanhoNovo } from "./posicaoNova.ts";
import { atribuirRaias } from "./raias.ts";
import type { Cenario, EtapaNode } from "./tipos.ts";

/**
 * Auditoria N12: igual ao esqueleto de fluxo novo, a atividade criada pelo "+" não inventa tempo nem frequência:
 * nasce em branco e aparece como "ponto a revisar" até ser preenchida (não soma custo que ninguém informou).
 */
function emBranco(no: EtapaNode): EtapaNode {
  return { ...no, data: { ...no.data, tempoMinutos: 0, frequenciaMensal: 0 } };
}

/** Espaço entre o card de origem e o novo (deixa a seta visível). */
export const VAO_PROXIMA = 64;

/**
 * Devolve o cenário com uma Atividade nova à direita de `origemId`, ligada a ele.
 * Cai no primeiro lugar livre da mesma fase se a direita estiver ocupada; alarga a fase se ela estiver cheia.
 * Só parte de uma Atividade (etapa). Devolve null se a origem não existe ou não é atividade.
 */
export function adicionarProxima(
  cenario: Cenario,
  origemId: string,
): { cenario: Cenario; novoId: string } | null {
  const origem = cenario.nodes.find((n) => n.id === origemId);
  if (!origem || tipoDoNo(origem) !== "etapa") return null;
  return inserirNaSequencia(cenario, origem, "etapa", true);
}

export function adicionarAtividadeNaSequencia(
  cenario: Cenario,
  selecionadoId: string | null,
  alvo: { x: number; y: number } | null = null,
  ocultas?: ReadonlySet<string>,
): { cenario: Cenario; novoId: string } {
  return adicionarElementoNaSequencia(cenario, "etapa", selecionadoId, alvo, ocultas);
}

type TipoSequencia = "etapa" | "decisao";

export function adicionarElementoNaSequencia(
  cenario: Cenario,
  tipo: TipoSequencia,
  selecionadoId: string | null,
  alvo: { x: number; y: number } | null = null,
  ocultas?: ReadonlySet<string>,
): { cenario: Cenario; novoId: string } {
  const atividades = cenario.nodes.filter((n) => tipoDoNo(n) === "etapa");
  const fim = cenario.nodes.find((n) => tipoDoNo(n) === "fim");
  const inicio = cenario.nodes.find((n) => tipoDoNo(n) === "inicio");
  const antesDoFim = cenario.edges.find((e) => e.target === fim?.id &&
    (e.data?.tipo ?? "normal") === "normal" && aceitaSaida(cenario.nodes.find((n) => n.id === e.source)));
  const origem = atividades.find((n) => n.id === selecionadoId) ??
    cenario.nodes.find((n) => n.id === antesDoFim?.source) ?? atividades.at(-1) ?? inicio;
  return inserirNaSequencia(cenario, origem, tipo, false, fim, alvo, ocultas);
}

function inserirNaSequencia(
  cenario: Cenario, origem: EtapaNode | undefined,
  tipo: TipoSequencia, semDados: boolean, fim?: EtapaNode, alvoSolto?: { x: number; y: number } | null, ocultas?: ReadonlySet<string>,
): { cenario: Cenario; novoId: string } {
  const criar = (posicao: EtapaNode["position"], c: Cenario) => {
    const elemento = criarElemento(tipo, posicao, c);
    return semDados ? emBranco(elemento) : elemento;
  };
  const t = origem && tamanhoNo(origem);
  const novo = tamanhoNovo(tipo);
  const fase = escolherFase(cenario, { selecionadoId: origem?.id, ocultas });
  const direita = origem && t ? { x: origem.position.x + t.largura + VAO_PROXIMA, y: origem.position.y } : null;
  const abaixo = origem && t ? {
    x: origem.position.x,
    y: origem.position.y + Math.max(t.altura, origem.height ? 0 : ALTURA_CARD_ESTIMADA) + VAO_PROXIMA,
  } : null;
  const alvo = direita && { x: direita.x + novo.largura / 2, y: direita.y + novo.altura / 2 };
  const saidas = cenario.edges.filter((e) => e.source === origem?.id && (e.data?.tipo ?? "normal") === "normal");
  const unica = saidas.length === 1 ? saidas[0] : saidas.find((e) => e.target === fim?.id);
  const destino = unica ? cenario.nodes.find((n) => n.id === unica.target && aceitaEntrada(n) && n.id !== origem?.id) : undefined;
  if (!alvoSolto && origem && t && unica && destino && destino.position.x >= origem.position.x + t.largura) {
    const inserido = inserirNoMeio(cenario, origem, destino, unica, tipo, criar);
    if (inserido) return inserido;
  }
  const tFase = fase && tamanhoNo(fase);
  const alvoValido = !fase || (alvo && tFase && alvo.x <= fase.position.x + tFase.largura && alvo.y <= fase.position.y + tFase.altura);
  const r = posicaoLivre(cenario, tipo, {
    alinhamentos: !alvoSolto && direita && abaixo ? [direita, abaixo] : undefined,
    selecionadoId: origem?.id, alvo: alvoSolto ?? (alvoValido ? alvo : null), ocultas,
  });
  const etapa = criar(r.posicao, cenario);
  const alargar = r.faseId && r.novaLarguraFase ? { id: r.faseId, largura: r.novaLarguraFase } : null;
  const nodes = [
    ...cenario.nodes.map((n) =>
      alargar && n.id === alargar.id
        ? { ...n, selected: false, style: { ...((n.style as object) ?? {}), width: alargar.largura } }
        : { ...n, selected: false },
    ),
    { ...etapa, selected: true },
  ];
  const base = { ...cenario, nodes };
  const edges = ligarInsercao(base, etapa.id, origem?.id, destino ? unica : undefined, saidas.length === 0 ? fim?.id : undefined);
  return {
    cenario: atribuirRaias({ ...cenario, nodes, edges }),
    novoId: etapa.id,
  };
}

/**
 * Insere o elemento entre a origem e o destino da saída única: empurra para a direita (só o necessário) o destino e tudo
 * que estiver à direita dele, alarga as fases que o atravessam e religa origem → nova → destino (a ligação antiga passa a
 * sair da nova, mantendo rótulo e tipo). É um único cenário novo, portanto um único passo de desfazer.
 */
function inserirNoMeio(
  cenario: Cenario, origem: EtapaNode, destino: EtapaNode, antiga: Cenario["edges"][number], tipo: TipoSequencia,
  criar: (posicao: EtapaNode["position"], c: Cenario) => EtapaNode,
): { cenario: Cenario; novoId: string } | null {
  const to = tamanhoNo(origem);
  const novo = tamanhoNovo(tipo);
  const vao = VAO_PROXIMA;
  const livreAtual = destino.position.x - (origem.position.x + to.largura);
  const necessario = vao + novo.largura + vao;
  const empurrar = Math.max(0, necessario - livreAtual);
  const limite = destino.position.x;
  const nodes = cenario.nodes.map((n) => {
    const base = { ...n, selected: false };
    if (empurrar <= 0) return base;
    if (tipoDoNo(n) === "raia") {
      const larg = tamanhoNo(n).largura;
      if (n.position.x >= limite) return { ...base, position: { x: n.position.x + empurrar, y: n.position.y } };
      // Fase que atravessa o destino: alarga para continuar contendo tudo o que foi empurrado.
      if (n.position.x + larg > limite) return { ...base, style: { ...((n.style as object) ?? {}), width: larg + empurrar } };
      return base;
    }
    return n.position.x >= limite ? { ...base, position: { x: n.position.x + empurrar, y: n.position.y } } : base;
  });
  const x = origem.position.x + to.largura + vao;
  const y = origem.position.y;
  const base = { ...cenario, nodes };
  if (!haEspacoPara(base, tipo, { x, y })) return null;
  const etapa = criar({ x, y }, base);
  nodes.push({ ...etapa, selected: true });
  const edges = ligarInsercao(base, etapa.id, origem.id, antiga);
  return {
    cenario: atribuirRaias({ ...cenario, nodes, edges }),
    novoId: etapa.id,
  };
}

function ligarInsercao(cenario: Cenario, novoId: string, origemId?: string, antiga?: Cenario["edges"][number], fimId?: string) {
  const edges = [...cenario.edges];
  const entrada = origemId && (
    novaLigacao(cenario, { source: origemId, target: novoId, sourceHandle: antiga?.sourceHandle }) ??
    novaLigacao(cenario, { source: origemId, target: novoId })
  );
  const origem = cenario.nodes.find((n) => n.id === origemId);
  const parteDeDecisao = origem && tipoDoNo(origem) === "decisao";
  const novaDecisao = cenario.nodes.some((n) => n.id === novoId && tipoDoNo(n) === "decisao");
  if (entrada) edges.push((parteDeDecisao || novaDecisao) && antiga ? { ...entrada, data: antiga.data } : entrada);
  if (antiga) {
    const saida = novaLigacao(cenario, {
      source: novoId, target: antiga.target,
      targetHandle: antiga.targetHandle === HANDLE_ENTRADA_TOPO ? HANDLE_ENTRADA_TOPO : null,
    });
    if (saida) {
      const dadosAnteriores = parteDeDecisao ? { ...antiga.data, rotulo: "", tipo: "normal" as const } : antiga.data;
      const data = saida.data?.rotulo && !dadosAnteriores?.rotulo
        ? { ...dadosAnteriores, rotulo: saida.data.rotulo, tipo: dadosAnteriores?.tipo ?? "normal" }
        : dadosAnteriores;
      edges[edges.indexOf(antiga)] = {
        ...antiga,
        ...(novaDecisao ? { id: saida.id } : {}),
        source: saida.source,
        sourceHandle: saida.sourceHandle,
        targetHandle: saida.targetHandle,
        data: novaDecisao ? saida.data : data,
      };
    }
  } else if (fimId) {
    const saida = novaLigacao(cenario, { source: novoId, target: fimId });
    if (saida) edges.push(saida);
  }
  return edges;
}
