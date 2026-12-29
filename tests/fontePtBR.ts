// Os testes que leem o código-fonte procuram os textos que a pessoa vê. Desde a v0.16.0 eles moram no
// catálogo, então trocamos cada t("chave") pelo valor pt-BR antes de aplicar as mesmas expressões.
import { ptBR } from "../src/lib/i18n/ptBR.ts";

const valor = (chave: string): string | undefined => (ptBR as Record<string, string>)[chave];

/** Posição logo depois do fecha-parêntese da chamada que começa em `inicio` (já dentro dos parênteses). */
function fimDaChamada(fonte: string, inicio: number): number {
  let nivel = 1;
  let aspas = "";
  for (let i = inicio; i < fonte.length; i++) {
    const c = fonte[i];
    if (aspas) {
      if (c === "\\") i++;
      else if (c === aspas) aspas = "";
    } else if (c === '"' || c === "'" || c === "`") aspas = c;
    else if ("({[".includes(c)) nivel++;
    else if (")}]".includes(c) && --nivel === 0) return i + 1;
  }
  return -1;
}

/** `{ nome: f.nome, n }` → { nome: "f.nome", n: "n" }. */
function lerVars(texto: string): Record<string, string> {
  const vars: Record<string, string> = {};
  const corpo = texto.trim().replace(/^,\s*\{/, "").replace(/\}\s*,?$/, "");
  let nivel = 0;
  let parte = "";
  const partes: string[] = [];
  for (const c of corpo) {
    if ("({[".includes(c)) nivel++;
    if (")}]".includes(c)) nivel--;
    if (c === "," && nivel === 0) { partes.push(parte); parte = ""; } else parte += c;
  }
  partes.push(parte);
  for (const p of partes) {
    const m = p.trim().match(/^(\w+)(?:\s*:\s*([\s\S]+))?$/);
    if (m) vars[m[1]] = m[2] ?? m[1];
  }
  return vars;
}

const comVars = (texto: string, vars: Record<string, string>, abre: string) =>
  texto.replace(/\{(\w+)\}/g, (m, nome: string) => (vars[nome] === undefined ? m : `${abre}${vars[nome]}}`));

export function expandirPtBR(fonte: string): string {
  let saida = "";
  let pos = 0;
  for (const m of fonte.matchAll(/\bt\("([\w.-]+)"/g)) {
    const texto = valor(m[1]);
    const depoisDaChave = m.index + m[0].length;
    const fim = texto === undefined ? -1 : fimDaChamada(fonte, depoisDaChave);
    // Chave montada na hora, desconhecida, ou chamada dentro de outra já trocada: fica como está.
    if (texto === undefined || fim < 0 || m.index < pos) continue;
    const vars = lerVars(fonte.slice(depoisDaChave, fim - 1));
    const temVars = Object.keys(vars).length > 0;
    const crase = `\`${comVars(texto, vars, "${")}\``;
    const antes = fonte.slice(pos, m.index);
    const fecha = fonte[fim] === "}";
    if (fecha && antes.endsWith("${")) {
      saida += antes.slice(0, -2) + comVars(texto, vars, "${");
      pos = fim + 1;
    } else if (fecha && antes.endsWith("={")) {
      saida += antes.slice(0, -1) + (temVars ? `{${crase}}` : `"${texto}"`);
      pos = fim + 1;
    } else if (fecha && antes.endsWith("{")) {
      saida += antes.slice(0, -1) + comVars(texto, vars, "{");
      pos = fim + 1;
    } else {
      saida += antes + (temVars ? crase : JSON.stringify(texto));
      pos = fim;
    }
  }
  return (saida + fonte.slice(pos)).replace(/<T k="([\w.-]+)"\s*\/>/g, (m, k: string) => valor(k) ?? m);
}
