// custos.ts e retorno.ts são protegidos e devolvem frases em pt-BR. Aqui elas são recompostas no idioma
// ativo a partir dos mesmos dados; nenhum número é recalculado. Em pt-BR o texto original volta intacto.
import { pendenciasRelatorio, situacaoCusto, type PendenciaCusto, type PendenciaRelatorio, type ResumoCenario, type SituacaoCusto } from "../custos.ts";
import { formatarMeses } from "../retorno.ts";
import { formatarNumero } from "../formato.ts";
import { idiomaAtivo, traduzir, type Chave, type Idioma } from "./index.ts";

const PENDENCIA: Record<PendenciaCusto, Chave> = {
  tempo: "custo.falta.tempo",
  frequencia: "custo.falta.frequencia",
  "custo-hora": "custo.falta.custoHora",
};

export function localizarSituacao(s: SituacaoCusto, idioma: Idioma = idiomaAtivo()): SituacaoCusto {
  if (idioma === "pt-BR" || s.estado === "completo") return s;
  if (s.estado === "vazio") return { ...s, texto: traduzir(idioma, "custo.semDados") };
  const itens = s.faltando.map((p) => traduzir(idioma, PENDENCIA[p]));
  const lista = itens.length <= 1 ? (itens[0] ?? "") : `${itens.slice(0, -1).join(", ")} ${traduzir(idioma, "comum.e")} ${itens[itens.length - 1]}`;
  return { ...s, texto: traduzir(idioma, "custo.faltaLista", { lista }) };
}

export function mesesRetorno(meses: number, idioma: Idioma = idiomaAtivo()): string {
  if (idioma === "pt-BR" || !Number.isFinite(meses) || meses < 0) return formatarMeses(meses);
  if (meses < 1) return traduzir(idioma, "retorno.menosDeUmMes");
  const m = Math.ceil(meses * 10 - 1e-9) / 10;
  return m === 1 ? traduzir(idioma, "retorno.umMes") : traduzir(idioma, "retorno.meses", { n: formatarNumero(m) });
}

const AVISOS: Record<string, Chave> = {
  "Subprocesso sem fluxo válido (excluído ou não selecionado).": "custo.subprocessoSemFluxo",
  "Ciclo de subprocessos ignorado no cálculo.": "custo.cicloIgnorado",
};

export function avisoCalculo(texto: string, idioma: Idioma = idiomaAtivo()): string {
  const chave = AVISOS[texto];
  return chave && idioma !== "pt-BR" ? traduzir(idioma, chave) : texto;
}

const REGRAS = ["notificacao", "digitacao", "conferencia", "documento", "planilha", "aprovacao", "padronizar"] as const;
const acharRegra = (id: string | undefined) => REGRAS.find((r) => r === id);

/**
 * O título gravado no Proposto fica em pt-BR; na tela ele segue o idioma, pela regra.
 * O id gravado ("regra:no") vale mais que a regra atual, porque é dele que veio o título.
 */
export function tituloSugestao(s: { id?: string; regraId?: string; titulo: string }, idioma: Idioma = idiomaAtivo()): string {
  const r = acharRegra(s.id?.split(":")[0]) ?? acharRegra(s.regraId);
  return r && idioma !== "pt-BR" ? traduzir(idioma, `sugestao.${r}.titulo`) : s.titulo;
}

export function comoSugestao(s: { regraId: string; como?: string }, idioma: Idioma = idiomaAtivo()): string | undefined {
  const r = acharRegra(s.regraId);
  return s.como && r && idioma !== "pt-BR" ? traduzir(idioma, `sugestao.${r}.como`) : s.como;
}

/** Mesma lista (e mesma ordem) de pendenciasRelatorio, com o que falta no idioma ativo. */
export function pendenciasLocalizadas(atual: ResumoCenario, proposto: ResumoCenario | null, idioma: Idioma = idiomaAtivo()): PendenciaRelatorio[] {
  const lista = pendenciasRelatorio(atual, proposto);
  if (idioma === "pt-BR") return lista;
  // Em cada cenário vêm primeiro as atividades e depois os equipamentos (estes já saem no idioma ativo).
  const textos = [atual, proposto].flatMap((r) => r
    ? [...r.etapasIncompletas.map((e) => localizarSituacao(situacaoCusto(e), idioma).texto), ...r.recursosIncompletos.map(() => null)]
    : []);
  return lista.map((p, i) => ({ ...p, texto: textos[i] ?? p.texto }));
}

/** O prefixo gravado na pendência fica em pt-BR (a contagem depende dele); aqui só muda o que aparece. */
export function nomePendencia(nome: string, idioma: Idioma = idiomaAtivo()): string {
  if (idioma === "pt-BR") return nome;
  if (nome.startsWith("Equipamento: ")) return traduzir(idioma, "relatorio.prefixoEquipamento", { nome: nome.slice("Equipamento: ".length) });
  if (nome.startsWith("Subprocesso: ")) return traduzir(idioma, "relatorio.prefixoSubprocesso", { nome: nome.slice("Subprocesso: ".length) });
  return nomeCalculado(nome, idioma);
}

/** "(sem nome)" é o rótulo que o motor dá à atividade sem título; nomes digitados ficam como estão. */
export function nomeCalculado(nome: string, idioma: Idioma = idiomaAtivo()): string {
  return nome === "(sem nome)" && idioma !== "pt-BR" ? traduzir(idioma, "custo.semNome") : nome;
}
