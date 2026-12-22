import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { buscarAtividades, comandosDisponiveis, filtrarComandos, itensDeAtividade, normalizar, type ItemAtividade } from "../src/lib/busca.ts";
import { resumoCenario } from "../src/lib/custos.ts";

const itens: ItemAtividade[] = [
  { id: "1", nome: "Conferir guias", cargo: "Analista", mensal: 100 },
  { id: "2", nome: "Receber e conferir", cargo: "Recepcionista", mensal: 50 },
  { id: "3", nome: "Análise de glosa", cargo: "Analista", mensal: 10 },
  { id: "4", nome: "Confirmar entrega", cargo: null, mensal: 0 },
];

test("UX-29: normaliza acentos e caixa", () => {
  assert.equal(normalizar("  ANÁLISE Ção "), "analise cao");
});

test("UX-29: ranking — começa com o termo, depois palavra, depois trecho, depois cargo; empate mantém a ordem", () => {
  assert.deepEqual(buscarAtividades(itens, "conf").map((i) => i.id), ["1", "4", "2"]);
  assert.deepEqual(buscarAtividades(itens, "analise").map((i) => i.id), ["3"]);
  assert.deepEqual(buscarAtividades(itens, "analist").map((i) => i.id), ["1", "3"]); // casa pelo cargo, na ordem original
});

test("UX-29: busca por cargo traz as atividades do cargo; sem termo devolve as primeiras; sem resultado devolve vazio", () => {
  assert.deepEqual(buscarAtividades(itens, "recepcionista").map((i) => i.id), ["2"]);
  assert.equal(buscarAtividades(itens, "").length, 4);
  assert.equal(buscarAtividades(itens, "", 2).length, 2);
  assert.deepEqual(buscarAtividades(itens, "zzz"), []);
});

test("UX-29: itens vêm só de atividades (sem início, fim, decisão ou raia) e a lista não altera o cenário", () => {
  const c = criarDadosExemplo().clientes[0];
  const f = c.fluxos[0];
  const antes = JSON.stringify(f.atual);
  const base = f.atual.nodes[0];
  const extra = (type: string, id: string) => ({ ...base, id, type, data: { ...base.data, label: id } });
  const misto = { ...f.atual, nodes: [...f.atual.nodes, extra("inicio", "i"), extra("fim", "f"), extra("decisao", "d"), extra("raia", "r")] };
  const r = itensDeAtividade(misto, c);
  assert.equal(r.length, f.atual.nodes.length);
  assert.ok(!r.some((i) => ["i", "f", "d", "r"].includes(i.id)));
  assert.equal(JSON.stringify(f.atual), antes);
  const soma = r.reduce((s, i) => s + i.mensal, 0);
  assert.ok(soma <= resumoCenario(f.atual, c).totalMensal + 0.01);
});

test("UX-29: comandos só de navegação; Proposto e comparativo só existem com Proposto; não repete a tela atual", () => {
  const sem = comandosDisponiveis("desenho", false).map((c) => c.id);
  assert.deepEqual(sem, ["tabela", "atual"]);
  const com = comandosDisponiveis("tabela", true).map((c) => c.id);
  assert.deepEqual(com, ["desenho", "atual", "proposto", "comparativo"]);
  assert.ok(!comandosDisponiveis("comparativo", true).some((c) => c.id === "comparativo"));
  assert.deepEqual(filtrarComandos(comandosDisponiveis("desenho", true), "compar").map((c) => c.id), ["comparativo"]);
  // nenhum comando destrutivo, de envio ou publicação
  const todos = comandosDisponiveis("desenho", true).map((c) => `${c.rotulo} ${c.palavras}`.toLowerCase()).join(" ");
  assert.doesNotMatch(todos, /exclu|apag|delet|enviar|publicar|compartilhar|criar proposto/);
});

test("UX-29: a paleta usa foco preso (hook do modal), é um diálogo nomeado e não grava dados", () => {
  const src = readFileSync(new URL("../src/components/PaletaComandos.tsx", import.meta.url), "utf8");
  assert.match(src, /useFocoNoModal\(caixa, aberta, campo\)/);
  assert.match(src, /role="dialog"/);
  assert.match(src, /aria-modal="true"/);
  assert.doesNotMatch(src, /atualizarCenario|atualizarFluxo|atualizarCliente|excluir/i);
});
