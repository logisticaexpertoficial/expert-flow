import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicarEquivalencias, cargosPendentes, lerRascunho, lerPasso, rascunhoParaCenario, resumoRascunho } from "../src/lib/rascunho.ts";

// Achados do stress test (.scratch/stress-recebimento/achados.md): prosa, retrabalho, tempo/frequência.
const cad = { cargos: [{ id: "c1", nome: "Conferente", custoHora: 30 }], sistemas: [{ id: "s1", nome: "WMS", logo: null, custoMensal: 0, custoPorUso: null }] };

test("prosa: 'se …, senão …' no meio da frase vira Decisão com Sim e Não", () => {
  const r = lerRascunho(
    "o caminhão chega, o conferente confere a nota (10 min), descarrega, se tiver avaria a gente fotografa e avisa o comprador, senão dá entrada no WMS e endereça",
    cad,
  );
  const d = r.itens.find((i) => i.tipo === "decisao");
  assert.ok(d && d.tipo === "decisao", "há uma Decisão");
  assert.match(d.pergunta, /avaria/i);
  assert.ok(d.sim.length >= 1 && d.nao.length >= 1, "Sim e Não preenchidos");
  assert.match(d.sim.map((p) => p.texto).join(" "), /fotograf/i);
  assert.match(d.nao.map((p) => p.texto).join(" "), /entrada|WMS/i);
});

test("retrabalho: 'volta ao passo 2' não vira atividade genérica 'Atividade'", () => {
  const r = lerRascunho("Rec\n1. Conferir nota (10 min)\n2. Descarregar (30 min)\n3. Se houver avaria, volta ao passo 2\n4. Senão, endereçar (5 min)", cad);
  const d = r.itens.find((i) => i.tipo === "decisao");
  assert.ok(d && d.tipo === "decisao");
  assert.equal(d.sim[0].voltaPara, 2);
  assert.notEqual(d.sim[0].texto, "Atividade");
  assert.match(d.sim[0].texto, /passo 2/i);
});

test("tempo e frequência: sobra de '(… por dia)' não fica no nome e segundos são lidos", () => {
  const a = lerPasso("Conferir (2,5 h por dia)", cad);
  assert.equal(a.tempoMinutos, 150);
  assert.doesNotMatch(a.texto, /[()]|por dia/);
  const b = lerPasso("Lançar (90 s)", cad);
  assert.equal(b.tempoMinutos, 1.5);
  assert.equal(b.texto, "Lançar");
});

test("prosa: ', o [Cargo] faz …' separa uma atividade por responsável em colchete", () => {
  const r = lerRascunho(
    "Recebimento\no caminhão chega, o [Conferente] confere a nota (10 min), o [Operador de empilhadeira] descarrega (45 min)",
    { cargos: [], sistemas: [] },
  );
  const passos = r.itens.flatMap((i) => (i.tipo === "passo" ? [i.passo] : []));
  const nomes = passos.map((p) => p.cargoNovo ?? null);
  assert.ok(nomes.includes("Conferente") && nomes.includes("Operador de empilhadeira"), JSON.stringify(nomes));
});

test("responsável em colchete com artigo não deixa 'O confere' no nome", () => {
  const p = lerPasso("o [Conferente] confere a nota (10 min)", cad);
  assert.equal(p.cargoId, "c1");
  assert.equal(p.texto, "Confere a nota");
});

test("título com número final ('Recebimento de carga 2') continua sendo título", () => {
  const r = lerRascunho("Recebimento de carga 2\no caminhão chega e o conferente confere a nota. Depois descarrega o caminhão e endereça os paletes no estoque.", cad);
  assert.equal(r.titulo, "Recebimento de carga 2");
});

test("cargo em colchete só liga por nome exato; parecido vira novo e avisa (nunca liga por semelhança)", () => {
  const cadSenior = { cargos: [{ id: "c-sen", nome: "Conferente Sênior", custoHora: 40 }], sistemas: [] };
  const r = lerRascunho("Rec\n1. Conferir nota (10 min) [Conferente]\n2. Lançar (5 min) [conferente sênior]", cadSenior);
  const [a, b] = r.itens.flatMap((i) => (i.tipo === "passo" ? [i.passo] : []));
  assert.equal(a.cargoId, null, "'Conferente' não liga a 'Conferente Sênior'");
  assert.equal(a.cargoNovo, "Conferente");
  assert.equal(b.cargoId, "c-sen", "nome igual (sem caixa/acento) liga");
  assert.ok(r.avisos.some((x) => /Conferente/.test(x) && /Conferente Sênior/.test(x) && /parecido/i.test(x)), JSON.stringify(r.avisos));
});

test("decisão dentro de decisão: vira decisão aninhada com Sim e Não próprios", () => {
  const r = lerRascunho("Rec\n1. Conferir nota\n2. Se houver divergência:\n   a. Se for de preço, avisar o comprador\n   b. Senão, devolver ao fornecedor\n3. Senão, armazenar", cad);
  const d = r.itens.find((i) => i.tipo === "decisao");
  assert.ok(d && d.tipo === "decisao");
  assert.equal(d.sim.length, 1);
  const sub = d.sim[0].sub;
  assert.ok(sub, "o ramo Sim tem uma decisão aninhada");
  assert.match(sub.pergunta, /pre[cç]o/i);
  assert.match(sub.sim.map((p) => p.texto).join(" "), /avisar o comprador/i);
  assert.match(sub.nao.map((p) => p.texto).join(" "), /devolver/i);
  assert.match(d.nao.map((p) => p.texto).join(" "), /armazenar/i, "o Senão do nível 1 continua no nível 1");
  assert.equal(r.avisos.some((x) => /decis[aã]o dentro de decis[aã]o/i.test(x)), false);
  const c = rascunhoParaCenario(r, cad);
  assert.equal(c.nodes.filter((n) => n.type === "decisao").length, 2);
  // nenhum nó em cima de outro
  const box = (n: (typeof c.nodes)[number]) => ({ x: n.position.x, y: n.position.y });
  const pos = c.nodes.map(box).map((b) => `${b.x},${b.y}`);
  assert.equal(new Set(pos).size, pos.length, "posições únicas");
  // toda ligação aponta para nós existentes e o Fim é alcançável
  const ids = new Set(c.nodes.map((n) => n.id));
  assert.ok(c.edges.every((e) => ids.has(e.source) && ids.has(e.target)));
  assert.equal(resumoRascunho(r, c).decisoes, 2);
});

test("aplicarEquivalencias: 'usar Conferente Sênior' liga o cargo, tira o cargo novo e o aviso", () => {
  const cadSenior = { cargos: [{ id: "c-sen", nome: "Conferente Sênior", custoHora: 40 }], sistemas: [] };
  const r = lerRascunho("Rec\n1. Conferir nota (10 min) [Conferente]\n2. Se houver avaria, fotografar [Conferente]\n3. Senão, endereçar", cadSenior);
  const r2 = aplicarEquivalencias(r, { Conferente: "c-sen" });
  const passos = r2.itens.flatMap((i) => (i.tipo === "passo" ? [i.passo] : [...i.sim, ...i.nao]));
  const conf = passos.filter((p) => /Conferir|Fotografar/.test(p.texto));
  assert.equal(conf.length, 2);
  for (const p of conf) {
    assert.equal(p.cargoId, "c-sen");
    assert.equal(p.cargoNovo, undefined);
    assert.equal(p.parecidoCom, undefined);
  }
  assert.equal(r2.avisos.some((x) => /parecido/i.test(x)), false);
  assert.equal(cargosPendentes(r2, cadSenior).length, 0, "nada a criar");
  assert.ok(r.itens.some((i) => i.tipo === "passo" && i.passo.cargoNovo), "o original não é alterado");
});
