// Mede a qualidade da IA do Rascunho com relatos fictícios, contra o leitor sem IA.
// Uso: OPENROUTER_API_KEY=... node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/avaliar-ia.ts
// Faz uma chamada paga por relato, na conta dona da chave. A chave vem só do ambiente e não é gravada.
import { readFileSync } from "node:fs";
import { ErroIA, organizarTexto, SEM_PASSOS } from "../src/lib/ia/cliente.ts";
import { prepararEnvio } from "../src/lib/ia/privacidade.ts";
import { lerRascunho, passosDoRamo } from "../src/lib/rascunho.ts";

type Relato = { nome: string; texto: string; passos: number; decisoes: number; tempos: number[]; volumes: number[]; fora: string[] };
const chave = process.env.OPENROUTER_API_KEY;
if (!chave) throw new Error("Defina OPENROUTER_API_KEY.");
const relatos = JSON.parse(readFileSync(new URL("../tests/fixtures/ia/relatos.json", import.meta.url), "utf8")) as Relato[];
const cadastro = { cargos: [], sistemas: [] };

/** Diferença até o gabarito: passos, decisões, tempos e volumes que faltam ou sobram, nomes longos (> 8 palavras) e conversa que virou atividade. */
function erros(texto: string, r: Relato): number {
  const itens = texto ? lerRascunho(texto, cadastro).itens : [];
  const passos = itens.flatMap((i) => (i.tipo === "passo" ? [i.passo] : [...passosDoRamo(i.sim), ...passosDoRamo(i.nao)]));
  const conjunto = (l: (number | null)[]) => new Set(l.filter((n): n is number => n !== null).map((n) => n.toFixed(1)));
  const diferenca = (a: Set<string>, b: Set<string>) => [...a].filter((x) => !b.has(x)).length + [...b].filter((x) => !a.has(x)).length;
  const nomes = passos.map((p) => p.texto);
  const sujos = nomes.filter((n) => n.split(/\s+/).length > 8 || r.fora.some((f) => n.toLowerCase().includes(f))).length;
  return sujos + Math.abs(passos.length - r.passos) + Math.abs(itens.filter((i) => i.tipo === "decisao").length - r.decisoes)
    + diferenca(conjunto(passos.map((p) => p.tempoMinutos)), conjunto(r.tempos))
    + diferenca(conjunto(passos.map((p) => (p.frequenciaHerdada ? null : p.frequenciaMensal))), conjunto(r.volumes));
}

let bons = 0, melhores = 0;
for (const r of relatos) {
  let texto = "", nota = "";
  try {
    const saida = await organizarTexto({ chave, enviado: prepararEnvio(r.texto).texto, cadastro });
    texto = saida.texto;
    nota = `${saida.perguntas.length} pergunta(s), ${saida.removidos} descartada(s)`;
  } catch (e) {
    // Falha de conexão, crédito ou chave não é nota baixa: interrompe a medição.
    if (!(e instanceof ErroIA) || e.message !== SEM_PASSOS) throw e;
    nota = e.message;
  }
  const comIA = erros(texto, r), semIA = erros(r.texto, r);
  if (comIA <= 2) bons += 1;
  if (comIA < semIA) melhores += 1;
  console.log(`\n## ${r.nome}: ${comIA} erro(s) com IA, ${semIA} sem IA. ${nota}\n${texto}`);
}
console.log(`\nPoucos ajustes (até 2 erros): ${bons} de ${relatos.length} (meta: 8). Melhor que sem IA: ${melhores} de ${relatos.length}.`);
