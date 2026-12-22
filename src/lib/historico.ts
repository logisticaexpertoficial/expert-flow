// Punch 10 — Desfazer/Refazer global (Ctrl+Z / Cmd+Z, Ctrl+Shift+Z / Ctrl+Y).
// Pilha pura e imutável: cada entrada guarda a lista de clientes (estrutura imutável, então só a referência)
// e a seleção da tela (cliente/fluxo/cenário) do momento, para o usuário voltar a ver o que mudou.
// Agrupamento: (1) gravações na mesma tarefa do navegador (ex.: excluir nó + ligações) viram uma entrada;
// (2) gravações com a mesma `chave` dentro da janela (digitar num campo, arrastar um nó) também.

export const LIMITE_HISTORICO = 100;
export const JANELA_AGRUPAR_MS = 800;

export type Selecao = { clienteId: string | null; fluxoId: string | null; cenario: "atual" | "proposto" };

export type Entrada<T> = { valor: T; selecao: Selecao };

export type Historico<T> = {
  passado: Entrada<T>[];
  futuro: Entrada<T>[];
  /** Última gravação registrada: chave e instante (ms), para agrupar. */
  ultima: { chave: string | null; em: number } | null;
};

export function historicoVazio<T>(): Historico<T> {
  return { passado: [], futuro: [], ultima: null };
}

export type OpcoesRegistro = {
  agora: number;
  /** Gravações seguidas com a mesma chave dentro da janela viram uma entrada só. */
  chave?: string | null;
  /** Força agrupar com a anterior (mesma tarefa do navegador). */
  mesmoLote?: boolean;
  limite?: number;
};

/** Chave de gesto ("arrastar:3"): vale do pressionar ao soltar, sem limite de tempo entre os movimentos. */
function ehChaveDeGesto(chave: string): boolean {
  return /^(?:arrastar|redimensionar):\d+$/.test(chave);
}

/**
 * Amarra a chave de arrastar/redimensionar ao gesto atual: pausas segurando o mouse não quebram o passo,
 * e soltar encerra o gesto (o próximo arrasto é outro passo). `estado.n` é o contador do gesto.
 */
export function comGesto(
  op: { historico?: boolean; chave?: string },
  changes: { type: string; dragging?: boolean; resizing?: boolean }[],
  estado: { n: number; arrastando?: boolean },
): { historico?: boolean; chave?: string } {
  if (op.chave === "arrastar") {
    const movendo = changes.some((c) => c.type === "position" && c.dragging === true);
    if (!movendo && !estado.arrastando) return { ...op, chave: "mover-teclado" };
    estado.arrastando = movendo;
  }
  const resultado = op.chave === "arrastar" || op.chave === "redimensionar" ? { ...op, chave: `${op.chave}:${estado.n}` } : op;
  if (changes.some((c) => (c.type === "position" && c.dragging === false) || (c.type === "dimensions" && c.resizing === false))) estado.n += 1;
  return resultado;
}

/** Registra o estado ANTERIOR a uma gravação. Limpa o "refazer" (nova ação). */
export function registrar<T>(h: Historico<T>, anterior: Entrada<T>, o: OpcoesRegistro): Historico<T> {
  const chave = o.chave ?? null;
  const agrupar =
    h.passado.length > 0 &&
    !!h.ultima &&
    (o.mesmoLote === true ||
      (chave !== null && h.ultima.chave === chave && (ehChaveDeGesto(chave) || o.agora - h.ultima.em <= JANELA_AGRUPAR_MS)));
  const ultima = { chave, em: o.agora };
  if (agrupar) return { passado: h.passado, futuro: [], ultima };
  const limite = o.limite ?? LIMITE_HISTORICO;
  const passado = [...h.passado, anterior];
  return { passado: passado.length > limite ? passado.slice(passado.length - limite) : passado, futuro: [], ultima };
}

/** Volta um passo: devolve o estado a aplicar e a pilha nova (o atual vai para o "refazer"). */
export function desfazer<T>(h: Historico<T>, atual: Entrada<T>): { historico: Historico<T>; entrada: Entrada<T> } | null {
  if (!h.passado.length) return null;
  const entrada = h.passado[h.passado.length - 1];
  return { entrada, historico: { passado: h.passado.slice(0, -1), futuro: [...h.futuro, atual], ultima: null } };
}

export function refazer<T>(h: Historico<T>, atual: Entrada<T>): { historico: Historico<T>; entrada: Entrada<T> } | null {
  if (!h.futuro.length) return null;
  const entrada = h.futuro[h.futuro.length - 1];
  return { entrada, historico: { passado: [...h.passado, atual], futuro: h.futuro.slice(0, -1), ultima: null } };
}

/** Atalho de teclado → ação. Ignora quando o foco está num campo de texto (lá vale o desfazer nativo). */
export function acaoDoAtalho(e: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  emCampoDeTexto: boolean;
}): "desfazer" | "refazer" | null {
  if (e.emCampoDeTexto || e.altKey || !(e.ctrlKey || e.metaKey)) return null;
  const k = e.key.toLowerCase();
  if (k === "z") return e.shiftKey ? "refazer" : "desfazer";
  if (k === "y" && !e.shiftKey) return "refazer";
  return null;
}

/** Campo onde o usuário digita (input de texto, textarea, select, contenteditable). */
export function ehCampoDeTexto(el: Element | null | undefined): boolean {
  if (!el || typeof (el as HTMLElement).closest !== "function") return false;
  const h = el as HTMLElement;
  if (h.isContentEditable) return true;
  const campo = h.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']");
  if (!campo) return false;
  if (campo.tagName !== "INPUT") return true;
  const tipo = ((campo as HTMLInputElement).type || "text").toLowerCase();
  return !["checkbox", "radio", "button", "submit", "reset", "range", "color", "file"].includes(tipo);
}

/**
 * Como uma rodada de mudanças do React Flow entra no Desfazer:
 * só seleção/medição → fora do histórico; arrastar/redimensionar → agrupa o gesto; o resto → passo próprio.
 */
export function opcoesDasMudancas(
  changes: { type: string; dragging?: boolean; resizing?: boolean }[],
): { historico?: boolean; chave?: string } {
  const relevantes = changes.filter((c) => c.type !== "select" && !(c.type === "dimensions" && !c.resizing));
  if (!relevantes.length) return { historico: false };
  if (relevantes.every((c) => c.type === "position")) return { chave: "arrastar" };
  if (relevantes.every((c) => c.type === "dimensions")) return { chave: "redimensionar" };
  return {};
}

/**
 * UX-07 — Um clique simples numa atividade faz o React Flow soltar o nó com `position` + `dragging: false`, mas sem
 * posição nova e sem arrasto anterior. Isso não é edição: não entra no Desfazer nem dispara o aviso de backup.
 * Descarta só esse "soltar vazio"; teclado (com posição) e arrasto real (com movimento pendente) continuam.
 */
export function semSoltarVazio<T extends { type: string; dragging?: boolean; position?: unknown }>(
  changes: T[],
  haArrastoPendente: boolean,
): T[] {
  if (haArrastoPendente) return changes;
  return changes.filter((c) => !(c.type === "position" && c.dragging === false && !c.position));
}
