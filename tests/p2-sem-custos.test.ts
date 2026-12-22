import { lerBackup } from "../src/lib/backup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { codificarPacote, criarPacote, decodificarPacote, lerPacote, lerPacoteTexto, removerCustos } from "../src/lib/compartilhar.ts";
import { criarClienteDeModelo } from "../src/lib/modelos.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { resumoHoras } from "../src/lib/relatorioHoras.ts";
import type { Cliente } from "../src/lib/tipos.ts";

// Cliente com custos em todos os lugares onde o app aceita R$.
function clienteComCustos(): { c: Cliente; fluxoId: string } {
  const c = criarClienteDeModelo("armazem");
  // Fluxo com atividades reais (o último do modelo só tem subprocessos): o mais rico em atividades com tempo, com Proposto.
  const nAtiv = (x: (typeof c.fluxos)[number]) => x.atual.nodes.filter((n) => n.type === "etapa" && n.data.tempoMinutos > 0).length;
  const f = [...c.fluxos].sort((a, b) => nAtiv(b) - nAtiv(a))[0];
  assert.ok(nAtiv(f) > 0, "o modelo precisa ter atividades");
  c.cargos.forEach((x, i) => (x.custoHora = 91.37 + i));
  c.sistemas.forEach((x, i) => { x.custoMensal = 7777.11 + i; x.custoPorUso = 3.14159; });
  c.recursos = [{ id: "rec1", nome: "Empilhadeira", tipo: "empilhadeira", quantidade: 2, horasPrevistas: 100, modoCusto: "mensal", custoHora: 55.5, custoMensal: 4321.99, horasReferencia: 176, notas: "" }];
  for (const cen of [f.atual, f.proposto]) cen?.nodes.forEach((n) => { if (n.type === "etapa") { n.data.custoHoraManual = 123.456; n.data.recursoIds = ["rec1"]; } });
  return { c, fluxoId: f.id };
}

const VALORES = ["91.37", "7777.11", "3.14159", "55.5", "4321.99", "123.456"];

test("P2: removerCustos não altera o cliente original", () => {
  const { c } = clienteComCustos();
  const antes = JSON.stringify(c);
  removerCustos(c);
  assert.equal(JSON.stringify(c), antes);
});

test("P2: pacote 'sem custos' não contém nenhum valor monetário (no JSON e no link)", async () => {
  const { c, fluxoId } = clienteComCustos();
  const p = criarPacote(c, fluxoId, { semCustos: true });
  assert.equal(p.semCustos, true);
  const json = JSON.stringify(p);
  for (const v of VALORES) assert.ok(!json.includes(v), `valor ${v} vazou no JSON`);
  assert.ok(p.cliente.cargos.every((x) => x.custoHora === 0));
  assert.ok(p.cliente.sistemas.every((x) => x.custoMensal === 0 && x.custoPorUso === null));
  assert.ok(p.cliente.recursos.every((x) => x.custoHora === null && x.custoMensal === null && x.horasReferencia === null));
  // O link é deflate: descomprimir e reler também não pode trazer os valores.
  const r = await decodificarPacote(await codificarPacote(p));
  assert.equal(r.ok, true);
  if (r.ok) for (const v of VALORES) assert.ok(!JSON.stringify(r.valor.cliente).includes(v));
});

test("P2: pacote completo (modo antigo) continua com os custos", () => {
  const { c, fluxoId } = clienteComCustos();
  const json = JSON.stringify(criarPacote(c, fluxoId));
  for (const v of VALORES) assert.ok(json.includes(v), `valor ${v} deveria estar no modo completo`);
  assert.equal(criarPacote(c, fluxoId).semCustos, undefined);
});

test("P2: arquivo adulterado (semCustos=true com custos dentro) é saneado na leitura", () => {
  const { c, fluxoId } = clienteComCustos();
  const adulterado = { ...criarPacote(c, fluxoId), semCustos: true };
  const r = lerPacoteTexto(JSON.stringify(adulterado));
  assert.equal(r.ok, true);
  if (r.ok) for (const v of VALORES) assert.ok(!JSON.stringify(r.valor.cliente).includes(v));
});

test("P2: lerPacote de pacote completo não marca semCustos", () => {
  const { c, fluxoId } = clienteComCustos();
  const r = lerPacote(JSON.parse(JSON.stringify(criarPacote(c, fluxoId))));
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.valor.pacote.semCustos, undefined);
});

test("P2: REGRESSÃO — horas e estrutura iguais com e sem custos; resumoCenario do original intacto", () => {
  const { c, fluxoId } = clienteComCustos();
  const f = c.fluxos.find((x) => x.id === fluxoId)!;
  const antes = JSON.stringify(resumoCenario(f.atual, c, undefined, "atual"));
  const sem = removerCustos(c);
  const fs = sem.fluxos.find((x) => x.id === fluxoId)!;
  // Original: nada mudou nas fórmulas nem nos dados.
  assert.equal(JSON.stringify(resumoCenario(f.atual, c, undefined, "atual")), antes);
  // Horas, tempos, nós e arestas idênticos.
  const ra = resumoCenario(f.atual, c, undefined, "atual");
  const rs = resumoCenario(fs.atual, sem, undefined, "atual");
  assert.equal(rs.horasMes, ra.horasMes);
  assert.equal(rs.cicloMinutos, ra.cicloMinutos);
  assert.deepEqual(fs.atual.edges, f.atual.edges);
  assert.deepEqual(fs.atual.nodes.map((n) => [n.id, n.data.label, n.data.tempoMinutos, n.data.frequenciaMensal, n.data.modo]),
                   f.atual.nodes.map((n) => [n.id, n.data.label, n.data.tempoMinutos, n.data.frequenciaMensal, n.data.modo]));
  // Sem custos, o motor devolve R$ 0 (nunca um valor "chutado").
  assert.equal(rs.totalMensal, 0);
});

test("P2: resumoHoras usa só horas e bate com o motor", () => {
  const { c, fluxoId } = clienteComCustos();
  const sem = removerCustos(c);
  const f = sem.fluxos.find((x) => x.id === fluxoId)!;
  const h = resumoHoras(f, sem);
  const original = c.fluxos.find((x) => x.id === fluxoId)!;
  assert.equal(h.horasAtual, resumoCenario(original.atual, c, undefined, "atual").horasMes);
  assert.ok(h.atividades.length > 0);
  for (const a of h.atividades) for (const m of a.mudancas) assert.ok(!/R\$|custo/i.test(m), `mudança com custo: ${m}`);
  if (f.proposto) assert.ok(h.horasLiberadasMes !== null);
});

test("v0.1 converte a tarifa e o pacote sem valores remove até resíduos em memória", async () => {
  const r = lerBackup(JSON.stringify({ nodes: [{ id: "a", data: { custoHora: 9876.54 } }] }));
  assert.ok(r.ok);
  const cliente = r.valor[0];
  const fluxo = cliente.fluxos[0];
  const data = fluxo.atual.nodes[0].data;
  assert.equal(data.custoHoraManual, 9876.54);
  assert.equal("custoHora" in data, false);
  Object.assign(data, { custoHora: 9876.54 });
  fluxo.proposto = structuredClone(fluxo.atual);
  cliente.fluxos.push({ ...structuredClone(fluxo), id: "outro" });
  assert.ok(!JSON.stringify(removerCustos(cliente)).includes("9876.54"));
  const pacote = criarPacote(cliente, fluxo.id, { semCustos: true });
  assert.ok(!JSON.stringify(pacote).includes("9876.54"));
  const link = await decodificarPacote(await codificarPacote(pacote));
  assert.ok(link.ok);
  assert.ok(!JSON.stringify(link.valor).includes("9876.54"));
});
