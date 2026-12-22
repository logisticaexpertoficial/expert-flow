import { lerNumero } from "./formato.ts";
import type { Cliente, ModoExecucao } from "./tipos.ts";

// F3 — Rascunho de fluxo a partir de texto. 100% local e determinístico (sem rede, sem chave de API):
// lista com marcadores ou numerada, um passo por linha, ou texto livre em parágrafos (frases, ";", "depois",
// "em seguida", "aí"…; "Quando X, …" vira o Início; frases só de contexto — "Isso acontece 300 vezes por mês",
// "Leva uns 15 minutos" — completam a atividade anterior; números por extenso e "meia hora" são entendidos),
// "Se …, …" / "Senão …" viram Decisão com saídas SIM/NÃO, "Pergunta?" seguida de "Sim: …"/"Não: …" também.
// Em cada passo reconhece tempo ("15 min", "2 h"), frequência ("200x/mês", "10 por dia", "5/semana"),
// cargo e sistemas do cadastro do cliente (pelo nome) e o modo (automático/sistema/manual).
// Retrabalho: "volta(r) ao passo 3" vira só uma ligação de retorno (o ramo termina ali, sem criar caixa).

export const PREFIXO_RASCUNHO = "[RASCUNHO]";
/** Dias úteis por mês e semanas por mês usados para converter "por dia"/"por semana". */
export const DIAS_UTEIS_MES = 20;
export const SEMANAS_MES = 4.33;

export const EXEMPLO_RASCUNHO = `Recebimento de mercadorias
1. Receber caminhão e conferir nota fiscal (15 min, 300x/mês)
2. Digitar a nota no ERP (10 min)
3. Conferir volumes contra a nota (20 min)
4. Se houver divergência, registrar ocorrência e avisar o comprador por e-mail (30 min, 40x/mês)
5. Senão, etiquetar e armazenar no endereço (12 min)
6. Sistema envia confirmação automática ao fornecedor (1 min)`;

export type PassoLido = {
  texto: string;
  tempoMinutos: number | null;
  frequenciaMensal: number | null;
  cargoId: string | null;
  /** Nome citado em [colchete] que não existe no cadastro: vira Cargo Pendente (sem R$/h) ao gerar o fluxo. */
  cargoNovo?: string;
  /** Cargo do cadastro de nome parecido com o `cargoNovo` (sugestão: não é vinculado sozinho). */
  parecidoCom?: string;
  sistemaIds: string[];
  modo: ModoExecucao;
  /** Número do passo (1-based) para onde volta, se o texto pedir retrabalho. */
  voltaPara: number | null;
  /** O texto só pede retrabalho ("volta ao passo 2"), sem outra ação: vira ligação de retorno, não atividade. */
  soVolta?: boolean;
  /** Decisão aninhada dentro de um ramo (o `texto` é a pergunta). Só 1 nível dentro da decisão principal. */
  sub?: { pergunta: string; sim: PassoLido[]; nao: PassoLido[] };
  /** Frequência veio do passo anterior (não estava no texto). */
  frequenciaHerdada?: boolean;
  /** Uso interno do leitor: frase só de contexto (tempo/volume), sem ação própria. */
  contexto?: boolean;
};

export type ItemRascunho =
  | { tipo: "passo"; passo: PassoLido; numero: number }
  | { tipo: "decisao"; pergunta: string; sim: PassoLido[]; nao: PassoLido[]; numero: number };
// `numero`: o que a pessoa escreveu na lista ("5. Carregar"); sem numeração no texto, a ordem do item.

export type RascunhoLido = {
  titulo: string | null;
  inicio: string | null;
  fim: string | null;
  itens: ItemRascunho[];
  avisos: string[];
};

/** Todas as atividades (inclusive as de decisões aninhadas) de uma lista de ramo. "Só volta" não é atividade. */
export function passosDoRamo(lista: PassoLido[]): PassoLido[] {
  return lista.flatMap((p) => (p.sub ? [...passosDoRamo(p.sub.sim), ...passosDoRamo(p.sub.nao)] : p.soVolta ? [] : [p]));
}
export function passosNosRamos(itens: ItemRascunho[]): PassoLido[] {
  const todos: PassoLido[] = [];
  const visitar = (l: PassoLido[]) => l.forEach((p) => { todos.push(p); if (p.sub) { visitar(p.sub.sim); visitar(p.sub.nao); } });
  for (const i of itens) if (i.tipo === "decisao") { visitar(i.sim); visitar(i.nao); }
  return todos;
}
export function passosDe(itens: ItemRascunho[]): PassoLido[] {
  return itens.flatMap((i) => (i.tipo === "passo" ? (i.passo.soVolta ? [] : [i.passo]) : [...passosDoRamo(i.sim), ...passosDoRamo(i.nao)]));
}
/** Todos os pedidos de retrabalho do texto, com ou sem ação própria. */
function voltasDe(itens: ItemRascunho[]): PassoLido[] {
  return [...itens.flatMap((i) => (i.tipo === "passo" ? [i.passo] : [])), ...passosNosRamos(itens)].filter((p) => p.voltaPara !== null);
}

export type Cadastro = Pick<Cliente, "cargos" | "sistemas">;

// ---------- normalização ----------
export function semAcento(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function capitalizar(s: string): string {
  const t = s.trim().replace(/\s+/g, " ").replace(/[.;,:!]+$/, "").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : t;
}

const MARCADOR = /^\s*(?:[-*•–—·>]+|\(?\d{1,3}[.)\-–:]|\(?[a-zA-Z][.)](?=\s)|passo\s+\d+\s*[:.\-–]|etapa\s+\d+\s*[:.\-–])\s*/i;

type Linha = { texto: string; recuo: number; marcada: boolean; titulo?: boolean; numero?: number };

/** Número escrito no marcador ("3. ", "(4) ", "passo 5:"); marcadores sem número → undefined. */
function numeroDoMarcador(linha: string): number | undefined {
  const m = linha.match(/^\s*(?:\(?(\d{1,3})[.)\-–:]|(?:passo|etapa)\s+(\d+)\s*[:.\-–])/i);
  return m ? Number(m[1] ?? m[2]) : undefined;
}

// Abreviações que não encerram frase ("aprox. 10 min", "ex. nota").
const ABREVIACOES = new Set(["aprox", "ex", "obs", "sr", "sra", "dr", "dra", "etc", "nº", "n", "p", "vs", "pág", "pag", "qtd", "qtde"]);
// Conectivos que separam ações dentro de uma frase corrida ("…, depois lança no ERP", "…, aí confere").
const RE_QUEBRA_CONECTIVO =
  /,?\s+(?:e\s+)?(?:depois|em seguida|por fim|finalmente|por [uú]ltimo|ap[oó]s isso|na sequ[eê]ncia|logo depois|logo ap[oó]s)\s*,?\s+(?!(?:de|do|da|dos|das|que|disso|disto)\b)|,\s*(?:e\s+)?(?:a[ií]|da[ií])\s+|\s+e\s+(?:a[ií]|da[ií])\s*,?\s+|,\s*(?=(?:se|caso)\s)|,\s*(?=(?:o|a|os|as)\s+\[)|,?\s+(?=sen[aã]o\b|se\s+n[aã]o\b)/i;

/** Quebra um trecho de prosa em frases: fim de frase (.!?), ";" e conectivos de sequência. */
function frases(texto: string): string[] {
  const partes: string[] = [];
  let atual = "";
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    atual += ch;
    if ((ch === "." || ch === "!" || ch === "?" || ch === ";") && /\s/.test(texto[i + 1] ?? "")) {
      const palavra = semAcento(atual.slice(0, -1).match(/(\S+)$/)?.[1] ?? "");
      const prox = texto.slice(i + 1).trimStart()[0] ?? "";
      // "aprox. 10 min" / "1.200": não quebra; "10 min. Depois": quebra.
      if (ch === "." && ABREVIACOES.has(palavra) && !/[A-ZÀ-Ú]/.test(prox)) continue;
      partes.push(ch === ";" ? atual.slice(0, -1) : atual);
      atual = "";
    }
  }
  partes.push(atual);
  return partes
    .flatMap((p) => p.split(RE_QUEBRA_CONECTIVO))
    .map((p) => p.trim().replace(/^[,;]\s*/, ""))
    .filter((p) => p && /[a-zà-úç]/i.test(p));
}

function linhasDoTexto(texto: string): Linha[] {
  const brutas = texto.replace(/\r/g, "").split("\n").filter((l) => l.trim());
  if (brutas.some((l) => MARCADOR.test(l))) {
    return brutas.map((l) => {
      const recuo = (l.match(/^\s*/)?.[0] ?? "").replace(/\t/g, "  ").length;
      const marcada = MARCADOR.test(l);
      return { texto: l.replace(MARCADOR, "").trim(), recuo, marcada, numero: numeroDoMarcador(l) };
    });
  }
  // Texto livre (parágrafos, mensagem de WhatsApp): junta linhas quebradas no meio da frase e separa em frases.
  const juntas: string[] = [];
  for (const l of brutas.map((b) => b.trim())) {
    const ant = juntas[juntas.length - 1];
    // Só junta quando a linha anterior claramente parou no meio ("…confere a", "…, e"): mensagens curtas
    // de WhatsApp (uma ação por linha, tudo minúsculo) continuam separadas.
    if (ant && /(?:,|\s(?:e|de|do|da|dos|das|o|a|os|as|que|com|para|pra|no|na|em|por|ao|um|uma))$/i.test(ant) && /^[a-zà-úç]/.test(l))
      juntas[juntas.length - 1] = `${ant} ${l}`;
    else juntas.push(l);
  }
  const linhas: Linha[] = [];
  // Título: primeira linha curta (até 7 palavras, sem número nem pontuação final) quando o resto é prosa.
  const primeira = juntas[0] ?? "";
  const restoEhProsa = juntas.slice(1).some((l) => /[.!?]/.test(l) || l.length > 40);
  if (
    juntas.length > 1 &&
    (/:$/.test(primeira) ||
      (restoEhProsa && primeira.split(/\s+/).length <= 7 && !/[.!?;,]$/.test(primeira) && !/\d+(?:[.,]\d+)?\s*(?:min|mins|minutos?|h|hrs?|horas?|x|vezes?|\/)/i.test(primeira) && !RE_CONDICAO_INICIAL.test(primeira)))
  ) {
    linhas.push({ texto: primeira.replace(/:$/, ""), recuo: 0, marcada: false, titulo: true });
    juntas.shift();
  }
  for (const l of juntas) for (const f of frases(l)) linhas.push({ texto: f, recuo: 0, marcada: false });
  return linhas;
}
const RE_CONDICAO_INICIAL = /^(?:se|caso|quando|qdo|qnd|sempre que|assim que|toda vez que|logo que)\b/i;

// ---------- números por extenso e durações coloquiais ----------
const PALAVRAS_NUMERO: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
  onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18,
  dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80,
  noventa: 90, cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300,
  quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, setecentos: 700,
  oitocentos: 800, novecentos: 900, mil: 1000,
};
const P_NUM = "um|uma|dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|catorze|quatorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|duzent[oa]s|trezent[oa]s|quatrocent[oa]s|quinhent[oa]s|seiscentos|setecentos|oitocentos|novecentos|mil";
// Só converte o número por extenso quando ele mede tempo ou frequência (o rótulo da atividade não muda).
const RE_NUM_EXTENSO = new RegExp(
  String.raw`\b((?:${P_NUM})(?:\s+e\s+(?:${P_NUM}))*)\b(?=\s+(?:min\b|minutos?\b|horas?\b|h\b)|\s+(?:[a-zà-úç]+\s+){0,2}?(?:x|vezes|vez|por|ao|no|na|a cada|\/)\s*(?:m[eê]s|dia|semana)\b)`,
  "gi",
);
function normalizarQuantidades(t: string): string {
  return t
    .replace(/\b(?:uma\s+)?hora\s+e\s+meia\b/gi, "90 min")
    .replace(/\bmeia\s+hora\b/gi, "30 min")
    .replace(/\b(\d+)\s*h\s*(\d{1,2})\s*(?:min\b)?/gi, (_, h, m) => `${Number(h) * 60 + Number(m)} min`)
    .replace(/\b(\d+)\s*(?:h|horas?)\s+e\s+(\d{1,2})\s*(?:min|minutos?)\b/gi, (_, h, m) => `${Number(h) * 60 + Number(m)} min`)
    .replace(RE_NUM_EXTENSO, (todo: string) => String(todo.split(/\s+e\s+/i).reduce((s, w) => s + (PALAVRAS_NUMERO[semAcento(w)] ?? 0), 0)));
}

// ---------- metadados do passo ----------
const NUM = String.raw`(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)`;
// Qualificadores coloquiais em volta do número ("leva uns 15 min", "em média 10 min", ", o que leva meia hora").
const QUALIF = String.raw`(?:(?:mais ou menos|uns|umas|cerca de|em m[eé]dia|aproximadamente|aprox\.?|por volta de|at[eé]|quase|no m[aá]ximo|no m[ií]nimo|tipo)\s+)*`;
const PRE_TEMPO = String.raw`(?:,\s*)?(?:(?:o que|que|e|isso|tudo)\s+)*(?:(?:leva(?:m)?|demora(?:m)?|dura(?:m)?|gasta(?:m)?|toma|levamos|demoramos|gastamos)\s+)?(?:(?:em|de|por)\s+)?${QUALIF}`;
const PRE_FREQ = String.raw`(?:,\s*)?(?:(?:o que|que|e|isso|tudo)\s+)*(?:(?:acontece(?:m)?|ocorre(?:m)?|roda(?:m)?|chega(?:m)?|s[aã]o|d[aá]|costuma(?:m)? ser|fazemos|temos|tem|recebemos)\s+)?(?:(?:em|de|por)\s+)?${QUALIF}`;
const RE_TEMPO = new RegExp(String.raw`${PRE_TEMPO}${NUM}\s*(h|hr|hrs|hora|horas|min|mins|minuto|minutos|m|s|seg|segs|segundos?)\b(?!\s*[/²])`, "i");
const RE_FREQ = new RegExp(
  String.raw`${PRE_FREQ}${NUM}\s*(?:(?:x|vezes|vez|execu[cç](?:[aã]o|[oõ]es))\s*(?:(?:por|ao|no|na|a cada)\s+|\/\s*)?|(?:[a-zà-úç]+\s+){0,2}?(?:(?:por|ao|no|na|a cada)\s+|\/\s*))(m[eê]s|dia|semana)\b`,
  "i",
);
const RE_FREQ_PALAVRA = /\b(diariamente|todo dia|todos os dias|semanalmente|toda semana|mensalmente|todo m[eê]s)\b/i;

/** NUM só captura números bem formados, então o leitor único sempre os reconhece. */
function numero(s: string): number {
  return lerNumero(s) ?? 0;
}

function lerFrequencia(t: string): { valor: number; trecho: string } | null {
  const m = t.match(RE_FREQ);
  if (m) {
    const n = numero(m[1]);
    const u = semAcento(m[2]);
    const valor = u === "dia" ? n * DIAS_UTEIS_MES : u === "semana" ? n * SEMANAS_MES : n;
    return { valor: Math.round(valor * 100) / 100, trecho: m[0] };
  }
  const p = t.match(RE_FREQ_PALAVRA);
  if (p) {
    const u = semAcento(p[1]);
    const valor = u.includes("dia") ? DIAS_UTEIS_MES : u.includes("semana") ? Math.round(SEMANAS_MES) : 1;
    return { valor, trecho: p[0] };
  }
  return null;
}

function lerTempo(t: string): { valor: number; trecho: string } | null {
  const m = t.match(RE_TEMPO);
  if (!m) return null;
  const n = numero(m[1]);
  const u = semAcento(m[2]);
  return { valor: u.startsWith("h") ? n * 60 : u === "s" || u.startsWith("seg") ? n / 60 : n, trecho: m[0] };
}

/** Encontra itens do cadastro citados no texto (nome inteiro ou sigla ≥ 2 letras como palavra). */
function citados<T extends { id: string; nome: string }>(t: string, itens: T[]): T[] {
  const alvo = ` ${semAcento(t).replace(/[^a-z0-9]+/g, " ")} `;
  return itens.filter((i) => {
    const nome = semAcento(i.nome).replace(/[^a-z0-9]+/g, " ").trim();
    if (!nome) return false;
    if (alvo.includes(` ${nome} `)) return true;
    // Primeira palavra significativa (ex.: "WMS" em "WMS", "ERP" em "ERP / pedidos", "Planilha" em "Planilha de exceções").
    const primeira = nome.split(" ")[0];
    return primeira.length >= 3 && alvo.includes(` ${primeira} `);
  });
}

const RE_AUTOMATICO = /\b(autom[aá]tic[oa]s?|automaticamente|rob[oô]|integra[cç][aã]o autom|sistema (?:envia|gera|calcula|dispara|atualiza|bloqueia|libera))\b/i;
const RE_SISTEMA = /\b(no|na|pelo|pela|via|com o|com a|em)\s+(erp|wms|tms|crm|sistema|portal|app|aplicativo|coletor|sap|totvs|protheus)\b/i;
const RE_MANUAL = /\b(papel|manual(?:mente)?|planilha|excel|caneta|prancheta|whatsapp|zap|telefone|liga[rç])\b/i;

// Muletas e sujeitos da fala que não fazem parte do nome da atividade.
const RE_MULETA_INICIO =
  /^(?:e\s+|a[ií]\s*,?\s+|da[ií]\s*,?\s+|ent[aã]o\s*,?\s+|primeiro(?:\s+de\s+tudo)?\s*,?\s+|basicamente\s*,?\s+|normalmente\s*,?\s+|geralmente\s*,?\s+|hoje\s+|aqui\s+|a gente\s+|n[oó]s\s+|eu\s+|o pessoal\s+|a turma\s+|(?:a gente\s+|n[oó]s\s+)?(?:tem(?:os)? que|precisa(?:mos)? (?:de\s+)?|[eé] preciso|vai|vamos)\s+(?=[a-zà-úç]+r\b)|pra\s+(?=[a-zà-úç]+r\b))/i;
const RE_MULETA_FIM = /(?:\s*,\s*|\s+)(?:o que|que|e|em|de|com|isso|mais ou menos|pra|para|tipo|n[eé]|t[aá])\s*$/i;
// Sobra de frase de contexto ("Isso acontece …", "Leva …"): sem palavra de ação, vira tempo/volume do passo anterior.
const PALAVRAS_CONTEXTO = new Set(
  "isso isto tudo processo esse essa este esta acontece acontecem ocorre ocorrem leva levam demora demoram dura duram gasta gastam sao e da costuma costumam ser mais ou menos geralmente normalmente em media cerca de uns umas por volta aproximadamente aprox o a os as que cada vez vezes tempo total no na ao mes dia semana mais menos quase ate tipo ne ta chega chegam temos tem fazemos recebemos roda rodam".split(" "),
);
function soContexto(resto: string): boolean {
  const palavras = semAcento(resto).replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
  return palavras.every((p) => PALAVRAS_CONTEXTO.has(p) || p.length <= 1);
}

function limparFala(t: string): string {
  let s = t.trim();
  for (let i = 0; i < 6; i++) {
    const antes = s;
    s = s.replace(RE_CONECTIVO, "").replace(RE_MULETA_INICIO, "").replace(RE_MULETA_FIM, "").trim();
    if (s === antes) break;
  }
  return s;
}

export function lerPasso(texto: string, cadastro: Cadastro): PassoLido {
  texto = normalizarQuantidades(texto.trim().replace(RE_CONECTIVO, ""));
  let t = texto;
  const tempo = lerTempo(t);
  if (tempo) t = t.replace(tempo.trecho, " ");
  const freq = lerFrequencia(t);
  if (freq) t = t.replace(freq.trecho, " ");
  // Responsável explícito: "[Cargo]", "— Cargo" no fim, "(responsável: Cargo)".
  let cargoId: string | null = null;
  let cargoNovo: string | undefined;
  let parecidoCom: string | undefined;
  // "o [Conferente] confere" → "[Conferente] confere" (o artigo não fica no nome da atividade).
  // Fronteira de palavra com letras acentuadas: o \b do JavaScript é só ASCII e tratava o "o" de "caminhão" como artigo.
  t = t.replace(/(?<![\p{L}\p{N}_])(?:o|a|os|as)\s+(?=\[[^\]]+\])/giu, "");
  // Colchete vazio sai; [Sistema do cadastro] vira texto comum (não é responsável).
  t = t.replace(/\[\s*\]/g, " ").replace(/\[([^\]]+)\]/g, (m, n: string) => (citados(n.trim(), cadastro.sistemas).length ? n.trim() : m));
  const explicito = t.match(/\[([^\]]+)\]|\b(?:respons[aá]vel|quem)\s*:\s*([^,;)]+)|\s[—–]\s*([^—–]+)$/i);
  if (explicito) {
    const nome = (explicito[1] ?? explicito[2] ?? explicito[3] ?? "").trim();
    // [Colchete] liga só por nome igual (sem caixa/acento): "parecido" nunca vincula sozinho (vira novo + aviso).
    const parecido = citados(nome, cadastro.cargos)[0];
    const achado = explicito[1] ? cadastro.cargos.find((c) => semAcento(c.nome).trim() === semAcento(nome)) : parecido;
    if (achado) {
      cargoId = achado.id;
      t = t.replace(explicito[0], " ");
    } else if (explicito[1] && nome) {
      cargoNovo = nome;
      if (parecido) parecidoCom = parecido.nome;
      t = t.replace(explicito[0], " ");
    }
  }
  // Colchetes que sobraram não ficam no nome da atividade.
  t = t.replace(/\[([^\]]+)\]/g, "$1");
  if (!cargoId) {
    const achado = citados(t, cadastro.cargos)[0];
    if (achado) {
      cargoId = achado.id;
      // "O conferente confere a nota" → "Confere a nota" (o cargo já vai no campo Responsável).
      const nome = achado.nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      t = t.replace(new RegExp(String.raw`^\s*(?:(?:o|a|os|as|um|uma)\s+)?${nome}\s+(?=[a-zà-úç]{3,})`, "i"), "");
    }
  }
  const sistemaIds = citados(t, cadastro.sistemas).map((s) => s.id);
  const voltaM = t.match(/\b(?:e\s+)?(?:volta(?:r)?|retorna(?:r)?|repete|repetir)\s+(?:para\s+|ao\s+|à\s+|a\s+)?(?:o\s+|a\s+)?(?:passo|etapa)\s+(\d{1,3})\b/i);
  if (voltaM) t = t.replace(voltaM[0], " ");
  // Limpa parênteses vazios ou só com separadores que sobraram.
  t = t.replace(/\(\s*(?:(?:por|ao|a cada|no|na|de|em)\s*)?(?:dia|semana|m[eê]s)?\s*\)/gi, " ").replace(/\(\s*[,;/·\s]*\)/g, " ").replace(/\s+[,;]\s*(?=[,;)]|$)/g, " ").replace(/\s{2,}/g, " ");
  t = limparFala(t.replace(/[.!;,\s]+$/, ""));
  const contexto = !!(tempo || freq) && soContexto(t);
  const soVolta = !!voltaM && !capitalizar(t);
  const modo: ModoExecucao = RE_AUTOMATICO.test(texto)
    ? "automatica"
    : RE_MANUAL.test(texto)
      ? sistemaIds.length || RE_SISTEMA.test(texto) ? "hibrida" : "manual"
      : sistemaIds.length || RE_SISTEMA.test(texto)
        ? "hibrida"
        : "manual";
  return {
    texto: capitalizar(t) || (voltaM ? `Voltar ao passo ${voltaM[1]}` : "Atividade"),
    // Automática: o tempo citado é de máquina, não de pessoa — não entra como custo de pessoas.
    tempoMinutos: modo === "automatica" ? (tempo ? 0 : null) : tempo ? Math.round(tempo.valor * 100) / 100 : null,
    frequenciaMensal: freq?.valor ?? null,
    cargoId,
    ...(cargoNovo ? { cargoNovo } : {}),
    ...(parecidoCom ? { parecidoCom } : {}),
    sistemaIds,
    modo,
    voltaPara: voltaM ? Number(voltaM[1]) : null,
    ...(soVolta ? { soVolta: true } : {}),
    ...(contexto ? { contexto: true } : {}),
  };
}

// ---------- estrutura (passos e decisões) ----------
const RE_SE = /^(?:se|caso)\s+(.+?)(?:\s*,\s*|\s+ent[aã]o\s+|\s*:\s*|\s*→\s*|\s*->\s*)(.+)$/i;
const RE_SE_SO = /^(?:se|caso)\s+(.+?)[?:]?$/i;
const RE_SENAO = /^(?:sen[aã]o|se\s+n[aã]o|caso\s+contr[aá]rio|do\s+contr[aá]rio|caso\s+n[aã]o)\b\s*[,:\-–→]?\s*(.*)$/i;
const RE_SIM = /^(?:se\s+sim|sim|s)\s*[:\-–→),]\s*(.+)$/i;
const RE_NAO = /^(?:n[aã]o|n)\s*[:\-–→)]\s*(.+)$/i;
const RE_INICIO = /^(?:in[ií]cio|come[cç]o|gatilho|evento inicial)\s*[:\-–]\s*(.+)$/i;
const RE_FIM = /^(?:fim|t[eé]rmino|final|resultado)\s*[:\-–]\s*(.+)$/i;
// Gatilho na primeira frase: "Quando o caminhão chega, …" / "Assim que o pedido entra no sistema, …".
const RE_GATILHO = /^(?:quando|qdo|qnd|assim que|sempre que|toda vez que|logo que)\s+(.+?)(?:\s*,\s*(.+))?$/i;
// "Quando/Sempre que faltar …, …" no meio do processo é condição (verbo no subjuntivo).
const RE_QUANDO_CONDICAO = /^(?:quando|qdo|qnd|sempre que|toda vez que)\s+(?=(?:n[aã]o\s+)?(?:houver|tiver|faltar|estiver|for|precisar|existir|passar|der|vier|chegar|aparecer|sobrar)\b)/i;
const RE_FALA_FINAL = /^(?:e\s+)?(?:pronto|[eé] isso|fim|acabou|e acabou|t[aá]|ok|beleza|basicamente [eé] isso)\s*[.!]*$/i;
// Verbos de ação comuns: marcam onde a condição termina quando não há vírgula ("se faltar item avisa o comprador").
const VERBOS_ACAO =
  "avisa avisar registra registrar liga ligar manda mandar envia enviar lanca lancar confere conferir separa separar armazena armazenar etiqueta etiquetar devolve devolver chama chamar abre abrir faz fazer segue seguir recusa recusar aprova aprovar comunica comunicar informa informar notifica notificar emite emitir imprime imprimir cancela cancelar bloqueia bloquear libera liberar solicita solicitar pede pedir aguarda aguardar espera esperar corrige corrigir ajusta ajustar atualiza atualizar cadastra cadastrar digita digitar anota anotar preenche preencher descarta descartar reembala reembalar recontar reconta guarda guardar expede expedir fatura faturar";
const SET_VERBOS = new Set(VERBOS_ACAO.split(" "));
const SUJEITOS = /^(?:a gente|n[oó]s|eu|o pessoal|o sistema|tem que|temos que|precisa|[eé] preciso)$/i;

/**
 * "se faltar item avisa o comprador" → ["faltar item", "avisa o comprador"].
 * Com vírgula depois, só corta em sujeito ("a gente") ou verbo conjugado (infinitivo pode ser parte da condição).
 */
function separarCondicao(resto: string, comInfinitivo: boolean): [string, string] | null {
  const ps = resto.split(/\s+/);
  for (let i = 2; i < ps.length; i++) {
    const dois = `${ps[i]} ${ps[i + 1] ?? ""}`.trim();
    const w = semAcento(ps[i]);
    const verbo = SET_VERBOS.has(w) && (comInfinitivo || !w.endsWith("r"));
    if (verbo || SUJEITOS.test(dois) || SUJEITOS.test(ps[i])) return [ps.slice(0, i).join(" "), ps.slice(i).join(" ")];
  }
  return null;
}

const SUBJUNTIVO: [RegExp, string][] = [
  [/^houver\b/i, "Há"],
  [/^tiver\b/i, "Tem"],
  [/^faltar\b/i, "Falta"],
  [/^estiver\b/i, "Está"],
  [/^for\b/i, "É"],
  [/^precisar\b/i, "Precisa"],
  [/^existir\b/i, "Existe"],
  [/^passar\b/i, "Passa"],
  [/^der\b/i, "Dá"],
  [/^vier\b/i, "Vem"],
  [/^chegar\b/i, "Chega"],
  [/^aparecer\b/i, "Aparece"],
  [/^sobrar\b/i, "Sobra"],
];
function pergunta(s: string): string {
  let t = s.trim().replace(/\?+$/, "");
  const nao = /^n[aã]o\s+/i.test(t);
  if (nao) t = t.replace(/^n[aã]o\s+/i, "");
  for (const [re, troca] of SUBJUNTIVO)
    if (re.test(t)) {
      t = t.replace(re, nao ? troca.toLowerCase() : troca);
      break;
    }
  return `${capitalizar(nao ? `Não ${t}` : t)}?`;
}
const RE_CONECTIVO = /^(?:e\s+)?(?:depois|em seguida|ent[aã]o|por fim|finalmente|por [uú]ltimo|ap[oó]s isso|na sequ[eê]ncia|logo depois|logo ap[oó]s)\s*,?\s+/i;
// "Se não houver, …" / "Caso contrário, se estiver ok, …": tira o resto da condição do ramo NÃO.
const RE_RESTO_CONDICAO = /^(?:n[aã]o\s+)?(?:houver|tiver|estiver|for|faltar|precisar|existir|der)\b[^,]*,\s*/i;

/** Acima disso a prévia continua, mas gerar fica bloqueado: o texto nunca é cortado em silêncio. */
export const LIMITE_TEXTO_RASCUNHO = 10_000;
export const AVISO_RASCUNHO_LONGO = (n: number) =>
  `O texto tem ${n.toLocaleString("pt-BR")} caracteres e o limite é ${LIMITE_TEXTO_RASCUNHO.toLocaleString("pt-BR")}. Nada foi cortado: divida em partes (um fluxo por vez) para gerar.`;

export function lerRascunho(texto: string, cadastro: Cadastro): RascunhoLido {
  const linhas = linhasDoTexto(texto);
  const avisos: string[] = [];
  let titulo: string | null = null;
  let inicio: string | null = null;
  let fim: string | null = null;
  const itens: ItemRascunho[] = [];
  let numero = 0;
  // Título: primeira linha sem marcador quando há linhas marcadas depois, ou terminada em ":"; na prosa, linha curta inicial.
  if (linhas[0]?.titulo) titulo = capitalizar(linhas.shift()!.texto);
  else if (linhas.length > 1 && (/:$/.test(linhas[0].texto) || (!linhas[0].marcada && linhas.slice(1).some((l) => l.marcada)))) {
    titulo = capitalizar(linhas.shift()!.texto);
  }
  let decisaoAberta: Extract<ItemRascunho, { tipo: "decisao" }> | null = null;
  let ramo: "sim" | "nao" | null = null;
  // Decisão aninhada aberta dentro do ramo atual da decisão principal (1 nível).
  let subAberta: NonNullable<PassoLido["sub"]> | null = null;
  let ramoSub: "sim" | "nao" = "sim";
  let recuoSub = -1;
  let recuoDecisao = -1;
  // Volume citado antes do primeiro passo ("Isso acontece 300 vezes por mês" logo após o gatilho).
  let volumeInicial: number | null = null;
  let complementos = 0;
  let aninhadas = 0;
  let ignorados = 0;

  /** Frase só de contexto: completa tempo/volume do último passo (sem criar atividade). */
  const complementar = (p: PassoLido): void => {
    const alvo =
      decisaoAberta && ramo && decisaoAberta[ramo].length
        ? decisaoAberta[ramo][decisaoAberta[ramo].length - 1]
        : itens.length && itens[itens.length - 1].tipo === "passo"
          ? (itens[itens.length - 1] as Extract<ItemRascunho, { tipo: "passo" }>).passo
          : null;
    if (!alvo) {
      if (p.frequenciaMensal !== null && volumeInicial === null) volumeInicial = p.frequenciaMensal;
      else ignorados += 1;
      return;
    }
    let usou = false;
    if (p.tempoMinutos !== null && alvo.tempoMinutos === null && alvo.modo !== "automatica") {
      alvo.tempoMinutos = p.tempoMinutos;
      usou = true;
    }
    if (p.frequenciaMensal !== null && alvo.frequenciaMensal === null) {
      alvo.frequenciaMensal = p.frequenciaMensal;
      usou = true;
    }
    if (usou) complementos += 1;
    else ignorados += 1;
  };

  for (const l of linhas) {
    let t = l.texto.trim();
    if (!t) continue;
    if (!l.marcada && RE_FALA_FINAL.test(t)) continue;
    let m: RegExpMatchArray | null;
    if ((m = t.match(RE_INICIO))) {
      inicio = capitalizar(m[1]);
      continue;
    }
    if ((m = t.match(RE_FIM))) {
      fim = capitalizar(m[1]);
      continue;
    }
    if (RE_QUANDO_CONDICAO.test(t) && (numero > 0 || inicio)) t = t.replace(RE_QUANDO_CONDICAO, "Se ");
    // Gatilho: "Quando X, Y" antes de qualquer passo → Início = X; Y é o primeiro passo.
    if (numero === 0 && !inicio && (m = t.match(RE_GATILHO))) {
      inicio = capitalizar(limparFala(m[1]));
      if (!m[2]?.trim()) continue;
      t = m[2].trim();
    }
    // Ramo "senão" da última decisão.
    if ((m = t.match(RE_SENAO)) && decisaoAberta && subAberta && l.recuo >= recuoSub && l.recuo > recuoDecisao) {
      // "b. Senão, …" no mesmo recuo da decisão aninhada: é o Não dela.
      ramoSub = "nao";
      const resto = m[1].replace(RE_RESTO_CONDICAO, "").trim();
      if (resto) subAberta.nao.push(lerPasso(resto, cadastro));
      continue;
    }
    if ((m = t.match(RE_SENAO)) && decisaoAberta) {
      subAberta = null;
      ramo = "nao";
      const resto = m[1].replace(RE_RESTO_CONDICAO, "").trim();
      if (resto) {
        const p = lerPasso(resto, cadastro);
        if (p.contexto) complementar(p);
        else decisaoAberta.nao.push(p);
      }
      continue;
    }
    if (decisaoAberta && (m = t.match(RE_SIM))) {
      ramo = "sim";
      decisaoAberta.sim.push(lerPasso(m[1], cadastro));
      continue;
    }
    if (decisaoAberta && (m = t.match(RE_NAO))) {
      ramo = "nao";
      decisaoAberta.nao.push(lerPasso(m[1], cadastro));
      continue;
    }
    // Linha recuada logo após uma decisão: continua o ramo atual.
    if (decisaoAberta && ramo && l.recuo > recuoDecisao && recuoDecisao >= 0) {
      // Linha mais recuada que a decisão aninhada aberta: ação dentro dela.
      if (subAberta && l.recuo > recuoSub && !RE_CONDICAO_INICIAL.test(t)) {
        subAberta[ramoSub].push(lerPasso(t, cadastro));
        continue;
      }
      if (RE_CONDICAO_INICIAL.test(t)) {
        if (subAberta && l.recuo > recuoSub) {
          aninhadas += 1; // 3º nível: vira atividade comum
          subAberta[ramoSub].push(lerPasso(t, cadastro));
          continue;
        }
        const mSe = t.match(RE_SE);
        const mSo = mSe ? null : t.match(RE_SE_SO);
        if (mSe || mSo) {
          const [simTxt, naoTxt] = mSe ? mSe[2].split(/\s*[,;]?\s+(?:sen[aã]o|caso contr[aá]rio|do contr[aá]rio)\s*,?\s*/i) : ["", undefined];
          const naoLimpo = naoTxt?.replace(RE_RESTO_CONDICAO, "").trim();
          const perg = pergunta(mSe ? mSe[1] : mSo![1]);
          const sub = { pergunta: perg, sim: simTxt?.trim() ? [lerPasso(simTxt, cadastro)] : [], nao: naoLimpo ? [lerPasso(naoLimpo, cadastro)] : [] };
          decisaoAberta[ramo].push({ texto: perg, tempoMinutos: null, frequenciaMensal: null, cargoId: null, sistemaIds: [], modo: "manual", voltaPara: null, sub });
          subAberta = sub;
          ramoSub = naoLimpo ? "nao" : "sim";
          recuoSub = l.recuo;
          continue;
        }
      }
      subAberta = null;
      decisaoAberta[ramo].push(lerPasso(t, cadastro));
      continue;
    }
    // "se faltar item avisa o comprador senão expede": condição sem vírgula, cortada no verbo de ação.
    if (/^(?:se|caso)\s+/i.test(t) && !RE_SENAO.test(t)) {
      const resto = t.replace(/^(?:se|caso)\s+/i, "");
      const corte = resto.search(/\s*(?:,|\s+ent[aã]o\s+|:|→|->)/i);
      const cond = corte >= 0 ? resto.slice(0, corte) : resto;
      const partes = separarCondicao(cond, corte < 0);
      if (partes) t = `Se ${partes[0]}, ${partes[1]}${corte >= 0 ? resto.slice(corte) : ""}`;
    }
    if ((m = t.match(RE_SE))) {
      numero += 1;
      // "Se X, faz A senão faz B" na mesma linha.
      const [simTxt, naoTxt] = m[2].split(/\s*[,;]?\s+(?:sen[aã]o|caso contr[aá]rio|do contr[aá]rio)\s*,?\s*/i);
      const naoLimpo = naoTxt?.replace(RE_RESTO_CONDICAO, "").trim();
      decisaoAberta = { tipo: "decisao", pergunta: pergunta(m[1]), sim: [lerPasso(simTxt, cadastro)], nao: naoLimpo ? [lerPasso(naoLimpo, cadastro)] : [], numero: l.numero ?? numero };
      ramo = naoLimpo ? "nao" : "sim";
      subAberta = null;
      recuoDecisao = l.recuo;
      itens.push(decisaoAberta);
      continue;
    }
    if (/\?\s*$/.test(t) || (m = t.match(RE_SE_SO))) {
      numero += 1;
      const q = m ? m[1] : t;
      decisaoAberta = { tipo: "decisao", pergunta: pergunta(limparFala(q)), sim: [], nao: [], numero: l.numero ?? numero };
      ramo = "sim";
      subAberta = null;
      recuoDecisao = l.recuo;
      itens.push(decisaoAberta);
      continue;
    }
    const passo = lerPasso(t, cadastro);
    // Frase de contexto ("Isso acontece umas 300 vezes por mês", "Leva uns 15 minutos") não vira atividade.
    if (passo.contexto && !l.marcada) {
      complementar(passo);
      continue;
    }
    delete passo.contexto;
    decisaoAberta = null;
    subAberta = null;
    ramo = null;
    recuoDecisao = -1;
    numero += 1;
    itens.push({ tipo: "passo", passo, numero: l.numero ?? numero });
  }
  for (const it of itens) {
    if (it.tipo === "passo") delete it.passo.contexto;
    else for (const p of [...passosDoRamo(it.sim), ...passosDoRamo(it.nao)]) delete p.contexto;
  }
  if (aninhadas) avisos.push(`${aninhadas} decisão de 3º nível virou atividade comum (o rascunho aninha só 1 nível de decisão): ajuste no desenho depois de gerar.`);
  if (complementos) avisos.push(`${complementos} frase(s) de contexto (tempo/volume) foram somadas à atividade anterior, sem criar caixas novas.`);
  if (ignorados) avisos.push(`${ignorados} frase(s) de contexto não tinham onde encaixar e foram ignoradas.`);
  // Volume do processo: passos da linha principal sem frequência herdam a última citada antes deles
  // (ramos de decisão não herdam — cada ramo tem o próprio volume).
  let volume: number | null = volumeInicial;
  let herdados = 0;
  const volumesHerdados = new Set<number>();
  for (const it of itens) {
    if (it.tipo !== "passo") continue;
    if (it.passo.frequenciaMensal !== null) volume = it.passo.frequenciaMensal;
    else if (volume !== null) {
      it.passo.frequenciaMensal = volume;
      it.passo.frequenciaHerdada = true;
      herdados += 1;
      volumesHerdados.add(volume);
    }
  }
  if (herdados) avisos.push(`${herdados} passo(s) sem frequência no texto usam o volume citado antes deles${volumesHerdados.size === 1 ? ` (${[...volumesHerdados][0]}x/mês)` : ""}. Ajuste se for diferente.`);
  for (const it of itens)
    if (it.tipo === "decisao" && it.sim.length === 0 && it.nao.length === 0)
      avisos.push(`A decisão "${it.pergunta}" não tem ações nos ramos SIM/NÃO; ligamos as duas saídas ao próximo passo.`);
  const numeros = new Set(itens.map((i) => i.numero));
  for (const alvo of new Set(voltasDe(itens).map((p) => p.voltaPara!)))
    if (!numeros.has(alvo)) avisos.push(`O texto pede para voltar ao passo ${alvo}, mas ele não existe na linha principal: ligue o retrabalho no desenho depois de gerar.`);
  const passos = passosDe(itens);
  const parecidos = new Map<string, string>();
  for (const p of passos) if (p.cargoNovo && p.parecidoCom) parecidos.set(p.cargoNovo, p.parecidoCom);
  for (const [novo, igual] of parecidos)
    avisos.push(`"${novo}" será criado como cargo novo, mas é parecido com "${igual}" (já no cadastro). Se for o mesmo cargo, escolha "${igual}" na atividade depois de gerar.`);
  const semTempo = passos.filter((p) => p.tempoMinutos === null && p.modo !== "automatica").length;
  const semFreq = passos.filter((p) => p.frequenciaMensal === null && p.modo !== "automatica").length;
  if (passos.length && semFreq) avisos.push(`${semFreq} atividade(s) sem frequência: ficam com custo incompleto até você preencher.`);
  if (passos.length && semTempo) avisos.push(`${semTempo} de ${passos.length} atividades sem tempo no texto: ficam com custo incompleto até você preencher.`);
  if (!itens.length) avisos.push("Nenhum passo reconhecido. Escreva um passo por linha (ex.: “1. Conferir nota (10 min)”) ou descreva o processo em frases.");
  return { titulo, inicio, fim, itens, avisos };
}

