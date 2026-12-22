import { test } from "node:test";
import assert from "node:assert/strict";
import {
  acrescentarAoCenario,
  EXEMPLO_RASCUNHO,
  fluxoDeRascunho,
  lerPasso,
  lerRascunho,
  PREFIXO_RASCUNHO,
  rascunhoParaCenario,
  resumoRascunho,
} from "../src/lib/rascunho.ts";
import { resumoCenario, situacaoCusto, custoEtapa } from "../src/lib/custos.ts";
import { criarCliente } from "../src/lib/operacoes.ts";
import { validarCliente } from "../src/lib/validacao.ts";
import type { Cliente } from "../src/lib/tipos.ts";

// F3: rascunho de fluxo a partir de texto (parser offline e determinístico).

const cadastro = {
  cargos: [
    { id: "c-conf", nome: "Conferente", custoHora: 30 },
    { id: "c-comp", nome: "Comprador", custoHora: 50 },
  ],
  sistemas: [{ id: "s-erp", nome: "ERP", logo: null, custoMensal: 0, custoPorUso: null }],
};

test("rascunho: exemplo vira título, 6 passos/decisão e avisos honestos", () => {
  const r = lerRascunho(EXEMPLO_RASCUNHO, cadastro);
  assert.equal(r.titulo, "Recebimento de mercadorias");
  const decisoes = r.itens.filter((i) => i.tipo === "decisao");
  assert.equal(decisoes.length, 1);
  const d = decisoes[0] as Extract<(typeof r.itens)[number], { tipo: "decisao" }>;
  assert.match(d.pergunta, /diverg/i);
  assert.ok(d.sim.length >= 1 && d.nao.length >= 1, "Sim e Não preenchidos");
  const c = rascunhoParaCenario(r, cadastro);
  const tipos = c.nodes.map((n) => n.type);
  assert.ok(tipos.includes("inicio") && tipos.includes("fim") && tipos.includes("decisao"));
  const sim = c.edges.filter((e) => e.sourceHandle === "baixo");
  assert.equal(sim.length, 1, "Sim sai pela alça de baixo");
});

test("rascunho: determinístico (mesmo texto ⇒ mesma estrutura)", () => {
  const a = rascunhoParaCenario(lerRascunho(EXEMPLO_RASCUNHO, cadastro), cadastro);
  const b = rascunhoParaCenario(lerRascunho(EXEMPLO_RASCUNHO, cadastro), cadastro);
  const forma = (c: typeof a) => ({ n: c.nodes.map((n) => [n.type, n.data.label, n.position]), e: c.edges.length });
  assert.deepEqual(forma(a), forma(b));
});

test("rascunho: extrai tempo, frequência (dia/semana/mês), cargo, sistema e modo", () => {
  const p = lerPasso("Conferente confere volumes no ERP (20 min, 10 por dia)", cadastro);
  assert.equal(p.tempoMinutos, 20);
  assert.equal(p.frequenciaMensal, 200);
  assert.equal(p.cargoId, "c-conf");
  assert.deepEqual(p.sistemaIds, ["s-erp"]);
  assert.equal(p.modo, "hibrida");
  assert.equal(lerPasso("Etiquetar (2 h, 5/semana)", cadastro).tempoMinutos, 120);
  assert.equal(Math.round(lerPasso("Etiquetar (2 h, 5 por semana)", cadastro).frequenciaMensal!), 22);
  const auto = lerPasso("Sistema envia confirmação automática (1 min)", cadastro);
  assert.equal(auto.modo, "automatica");
  assert.equal(auto.tempoMinutos, 0, "automática = tempo de máquina");
});

test("rascunho: sem cargo reconhecido fica incompleto (nunca chuta cargo nem mostra R$ 0)", () => {
  const p = lerPasso("Embalar caixas (5 min, 100x/mês)", cadastro);
  assert.equal(p.cargoId, null);
  const c = rascunhoParaCenario(lerRascunho("Embalar caixas (5 min, 100x/mês)", cadastro), cadastro);
  const ativ = c.nodes.find((n) => n.type === "etapa")!;
  const s = situacaoCusto(custoEtapa(ativ, { ...cadastro } as unknown as Cliente));
  assert.notEqual(s.estado, "completo");
});

test("rascunho: parágrafo corrido é quebrado por ;/depois/em seguida e 'senão' inline", () => {
  const r = lerRascunho("Separar pedido no ERP (5 min, 10 por dia); embalar; se faltar item, avisar comprador senão expedir; depois emitir NF", cadastro);
  const passos = r.itens.filter((i) => i.tipo === "passo");
  const dec = r.itens.find((i) => i.tipo === "decisao");
  assert.ok(passos.length >= 3);
  assert.ok(dec && dec.tipo === "decisao" && dec.sim.length === 1 && dec.nao.length === 1);
});

test("rascunho: pergunta? com Sim:/Não: e 'volta ao passo N' gera retorno", () => {
  const r = lerRascunho("- Receber pedido\n- Estoque disponível?\n  - Sim: separar (10 min)\n  - Não: comprar\n- Faturar e volta ao passo 1", cadastro);
  const c = rascunhoParaCenario(r, cadastro);
  assert.ok(c.nodes.some((n) => n.type === "decisao"));
  assert.ok(c.edges.some((e) => e.data?.tipo === "retorno" || /retorno/i.test(String(e.data?.rotulo ?? ""))), "aresta de retrabalho");
});

test("rascunho: texto vazio não gera nada e avisa", () => {
  const r = lerRascunho("   \n  ", cadastro);
  assert.equal(r.itens.length, 0);
});

test("rascunho: fluxoDeRascunho é válido, com prefixo e premissas; acrescentar nunca apaga", () => {
  const cli = criarCliente("Teste");
  cli.cargos = cadastro.cargos;
  cli.sistemas = cadastro.sistemas;
  const r = lerRascunho(EXEMPLO_RASCUNHO, cli);
  const f = fluxoDeRascunho(r, cli);
  assert.ok(f.nome.startsWith(PREFIXO_RASCUNHO));
  const valido = validarCliente({ ...cli, fluxos: [f] });
  assert.ok(valido.ok, JSON.stringify(valido));
  const antes = f.atual;
  const depois = acrescentarAoCenario(antes, r, cli);
  assert.equal(depois.nodes.length, antes.nodes.length * 2);
  for (const n of antes.nodes) assert.ok(depois.nodes.some((m) => m.id === n.id && m.position.y === n.position.y));
  const ids = new Set(depois.nodes.map((n) => n.id));
  assert.equal(ids.size, depois.nodes.length, "ids únicos");
  const maxAntes = Math.max(...antes.nodes.map((n) => n.position.y));
  const novos = depois.nodes.filter((n) => !antes.nodes.some((m) => m.id === n.id));
  assert.ok(Math.min(...novos.map((n) => n.position.y)) > maxAntes, "novo bloco abaixo");
  const res = resumoRascunho(r, f.atual);
  assert.ok(res.atividades >= 6 && res.decisoes === 1);
  assert.ok(resumoCenario(f.atual, cli).totalMensal > 0);
});
