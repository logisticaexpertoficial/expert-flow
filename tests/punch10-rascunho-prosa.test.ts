import { test } from "node:test";
import assert from "node:assert/strict";
import { fluxoDeRascunho, lerPasso, lerRascunho, rascunhoParaCenario } from "../src/lib/rascunho.ts";
import { criarCliente } from "../src/lib/operacoes.ts";
import { validarCliente } from "../src/lib/validacao.ts";

// Punch 10 — item 3: rascunho a partir de texto corrido (parágrafos, e-mail, WhatsApp), offline e determinístico.

const cadastro = {
  cargos: [
    { id: "c-conf", nome: "Conferente", custoHora: 30 },
    { id: "c-comp", nome: "Comprador", custoHora: 50 },
  ],
  sistemas: [{ id: "s-erp", nome: "ERP", logo: null, custoMensal: 0, custoPorUso: null }],
};
type Lido = ReturnType<typeof lerRascunho>;
type Decisao = Extract<Lido["itens"][number], { tipo: "decisao" }>;
type PassoItem = Extract<Lido["itens"][number], { tipo: "passo" }>;
const passos = (r: Lido) => r.itens.filter((i): i is PassoItem => i.tipo === "passo").map((i) => i.passo);
const decisoes = (r: Lido) => r.itens.filter((i): i is Decisao => i.tipo === "decisao");
const todosRotulos = (r: Lido) => r.itens.flatMap((i) => (i.tipo === "passo" ? [i.passo.texto] : [i.pergunta, ...i.sim.map((p) => p.texto), ...i.nao.map((p) => p.texto)]));
// Muletas da fala que nunca devem aparecer no nome de uma caixa.
const MULETAS = /\b(uns|umas|a gente|isso acontece|leva|levam|cerca de|o que|em média|mais ou menos|aí|daí|depois|em seguida|por fim)\b/i;

const PROSA = `Recebimento no CD

Quando o caminhão chega na doca, o conferente confere a nota fiscal. Isso acontece umas 300 vezes por mês e leva uns 15 minutos.
Depois a gente lança a nota no ERP, cerca de 10 min. Em seguida o conferente confere os volumes contra a nota (20 minutos).
Se houver divergência, a gente registra a ocorrência e avisa o comprador por e-mail, o que leva meia hora. Caso contrário, etiquetamos e armazenamos no endereço em uns 12 minutos.
Por fim o sistema envia a confirmação automática ao fornecedor.`;

test("prosa: parágrafos viram título, gatilho, passos com tempo/volume e decisão com dois ramos", () => {
  const r = lerRascunho(PROSA, cadastro);
  assert.equal(r.titulo, "Recebimento no CD");
  assert.match(r.inicio ?? "", /caminhão chega na doca/i);
  const p = passos(r);
  assert.equal(p.length, 4, JSON.stringify(todosRotulos(r)));
  assert.equal(p[0].texto, "Confere a nota fiscal");
  assert.equal(p[0].cargoId, "c-conf");
  assert.equal(p[0].tempoMinutos, 15, "tempo da frase de contexto completa o passo anterior");
  assert.equal(p[0].frequenciaMensal, 300);
  assert.equal(p[1].texto, "Lança a nota no ERP");
  assert.equal(p[1].tempoMinutos, 10);
  assert.deepEqual(p[1].sistemaIds, ["s-erp"]);
  assert.equal(p[1].frequenciaMensal, 300);
  assert.equal(p[1].frequenciaHerdada, true, "volume herdado é sinalizado");
  assert.equal(p[2].tempoMinutos, 20);
  assert.equal(p[3].modo, "automatica");
  const [d] = decisoes(r);
  assert.equal(d.pergunta, "Há divergência?");
  assert.equal(d.sim.length, 1);
  assert.equal(d.sim[0].tempoMinutos, 30, "meia hora = 30 min");
  assert.equal(d.sim[0].cargoId, "c-comp");
  assert.equal(d.nao.length, 1);
  assert.equal(d.nao[0].tempoMinutos, 12);
  for (const rot of todosRotulos(r)) assert.doesNotMatch(rot, MULETAS, `rótulo limpo: ${rot}`);
  assert.ok(r.avisos.some((a) => /contexto/.test(a)), "avisa que frase de contexto foi somada");
  // Fluxo gerado é válido e o desenho tem início/fim/decisão.
  const cli = criarCliente("Prosa");
  cli.cargos = cadastro.cargos;
  cli.sistemas = cadastro.sistemas;
  const f = fluxoDeRascunho(lerRascunho(PROSA, cli), cli);
  assert.ok(validarCliente({ ...cli, fluxos: [f] }).ok);
  const tipos = rascunhoParaCenario(r, cadastro).nodes.map((n) => n.type);
  assert.ok(tipos.includes("inicio") && tipos.includes("fim") && tipos.includes("decisao"));
});

test("prosa: mensagem de WhatsApp (minúsculas, sem acento, 'qdo', 'aí', 'senao', 'e pronto')", () => {
  const zap = `recebimento no cd
qdo chega o caminhão, o conferente confere a nf (uns quinze minutos)
isso acontece umas trezentas vezes por mes
aí lança no ERP uns 10 minutos
se tiver divergencia avisa o comprador por whatsapp
senao armazena
e pronto`;
  const r = lerRascunho(zap, cadastro);
  assert.equal(r.titulo, "Recebimento no cd");
  assert.match(r.inicio ?? "", /chega o caminhão/i);
  const p = passos(r);
  assert.deepEqual(p.map((x) => x.texto), ["Confere a nf", "Lança no ERP"]);
  assert.equal(p[0].tempoMinutos, 15, "número por extenso");
  assert.equal(p[0].frequenciaMensal, 300, "trezentas vezes por mes");
  assert.equal(p[1].tempoMinutos, 10);
  const [d] = decisoes(r);
  assert.equal(d.pergunta, "Tem divergencia?");
  assert.deepEqual(d.sim.map((x) => x.texto), ["Avisa o comprador por whatsapp"]);
  assert.equal(d.sim[0].modo, "manual");
  assert.deepEqual(d.nao.map((x) => x.texto), ["Armazena"]);
  assert.equal(todosRotulos(r).some((t) => /pronto/i.test(t)), false, "'e pronto' não vira caixa");
});

test("prosa: frase corrida com ';', 'e aí', condição sem vírgula antes do verbo e volume por semana", () => {
  const t =
    "A gente separa os pedidos no ERP, leva uns 5 min, são uns 1.200 pedidos por mês; depois embala em 3 minutos e aí imprime a etiqueta. Se faltar item a gente liga pro cliente, senão expede. Duas vezes por semana fazemos o inventário rotativo, que leva hora e meia.";
  const r = lerRascunho(t, cadastro);
  assert.equal(r.titulo, null);
  const p = passos(r);
  assert.deepEqual(p.map((x) => x.texto), ["Separa os pedidos no ERP", "Embala", "Imprime a etiqueta", "Fazemos o inventário rotativo"]);
  assert.equal(p[0].tempoMinutos, 5);
  assert.equal(p[0].frequenciaMensal, 1200, "1.200 = mil e duzentos");
  assert.equal(p[1].tempoMinutos, 3);
  assert.equal(p[2].tempoMinutos, null, "sem tempo no texto fica incompleto (nunca chuta)");
  assert.equal(p[3].tempoMinutos, 90, "hora e meia");
  assert.ok(Math.abs((p[3].frequenciaMensal ?? 0) - 8.66) < 0.01, "2x/semana");
  const [d] = decisoes(r);
  assert.equal(d.pergunta, "Falta item?");
  assert.deepEqual(d.sim.map((x) => x.texto), ["Liga pro cliente"]);
  assert.deepEqual(d.nao.map((x) => x.texto), ["Expede"]);
  assert.ok(r.avisos.some((a) => /1200x\/mês/.test(a)), "aviso de herança mostra o volume certo");
  for (const rot of todosRotulos(r)) assert.doesNotMatch(rot, MULETAS, `rótulo limpo: ${rot}`);
});

test("prosa: durações coloquiais e números por extenso só quando medem tempo/volume", () => {
  assert.equal(lerPasso("Conferir a carga, leva uma hora e meia", cadastro).tempoMinutos, 90);
  assert.equal(lerPasso("Conferir a carga (1h30)", cadastro).tempoMinutos, 90);
  assert.equal(lerPasso("Conferir a carga em 1 hora e 30 minutos", cadastro).tempoMinutos, 90);
  assert.equal(lerPasso("Conferir a carga, demora uns vinte e cinco minutos", cadastro).tempoMinutos, 25);
  const x = lerPasso("Separar duas caixas, dez vezes por dia", cadastro);
  assert.equal(x.texto, "Separar duas caixas", "número no nome da atividade é preservado");
  assert.equal(x.frequenciaMensal, 200, "10x/dia × 20 dias úteis");
  assert.equal(lerPasso("Montar palete, aprox. 8 min", cadastro).tempoMinutos, 8);
});

test("prosa: determinística, sem rede e sem efeitos colaterais", () => {
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = (() => {
    throw new Error("rascunho não pode usar rede");
  }) as typeof fetch;
  try {
    const a = lerRascunho(PROSA, cadastro);
    const b = lerRascunho(PROSA, cadastro);
    assert.deepEqual(a, b);
    assert.deepEqual(rascunhoParaCenario(a, cadastro, { deslocamento: { x: 0, y: 0 } }).nodes.length, rascunhoParaCenario(b, cadastro).nodes.length);
  } finally {
    globalThis.fetch = fetchOriginal;
  }
  // Lista curta sem pontuação continua uma linha = um passo (sem virar título).
  const curto = lerRascunho("Separar\nEmbalar", cadastro);
  assert.equal(curto.titulo, null);
  assert.equal(passos(curto).length, 2);
});
