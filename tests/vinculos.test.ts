import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { composicaoAtividade } from "../src/lib/composicao.ts";
import { custoEtapa, situacaoCusto } from "../src/lib/custos.ts";
import { taxaExibida } from "../src/lib/edicaoRapida.ts";
import { criarElemento } from "../src/lib/elementos.ts";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import type { Cliente, EtapaData } from "../src/lib/tipos.ts";
import { alternarOpcao, cadastrarPeloNome, definirResponsavel, filtrarOpcoes, mesmoNome } from "../src/lib/vinculos.ts";

const ler = (c: string) => readFileSync(new URL(`../src/components/${c}.tsx`, import.meta.url), "utf8");

function base(): { cliente: Cliente; d: EtapaData } {
  const cliente = criarCliente("Cliente");
  cliente.cargos = [{ id: "a", nome: "Analista", custoHora: 80 }, { id: "g", nome: "Gerente", custoHora: 150 }];
  cliente.sistemas = [{ id: "s1", nome: "ERP", logo: null, custoMensal: 100, custoPorUso: null }];
  const no = criarElemento("etapa", { x: 0, y: 0 }, criarFluxo("F").atual);
  Object.assign(no.data, { cargoId: "a", tempoMinutos: 60, frequenciaMensal: 10 });
  return { cliente, d: no.data };
}
const custo = (d: EtapaData, cliente: Cliente) => custoEtapa({ id: "x", position: { x: 0, y: 0 }, data: d }, cliente);

test("trocar o responsável usa a taxa do cargo e tira a pessoa de Participam", () => {
  assert.deepEqual(definirResponsavel({ envolvidosIds: ["g"] }, "g"), { cargoId: "g", custoHoraManual: null, envolvidosIds: [] });
  assert.deepEqual(definirResponsavel({ envolvidosIds: ["g"] }, null), { cargoId: null }, "quem participa não é promovido sem pedir");
});

test("tirar o responsável deixa o custo incompleto, nunca R$ 0", () => {
  const { cliente, d } = base();
  assert.equal(custo(d, cliente).mensal, 800);
  assert.notEqual(situacaoCusto(custo({ ...d, ...alternarOpcao(d, "responsavel", "a") }, cliente)).estado, "completo");
});

test("participantes não somam custo; o segundo clique tira", () => {
  const { cliente, d } = base();
  const com = { ...d, ...alternarOpcao(d, "participam", "g") };
  assert.deepEqual(com.envolvidosIds, ["g"]);
  assert.equal(custo(com, cliente).mensal, 800);
  assert.equal(composicaoAtividade(com, cliente).contagem.gente, 2);
  assert.deepEqual({ ...com, ...alternarOpcao(com, "participam", "g") }.envolvidosIds, []);
});

test("equipamentos e sistemas aceitam vários, sem repetir", () => {
  const { d } = base();
  const um = { ...d, ...alternarOpcao(d, "recursos", "r1") };
  assert.deepEqual(alternarOpcao(um, "recursos", "r2"), { recursoIds: ["r1", "r2"] });
  assert.deepEqual(alternarOpcao(um, "recursos", "r1"), { recursoIds: [] });
  assert.deepEqual(alternarOpcao(d, "sistemas", "s1"), { sistemaIds: ["s1"] });
});

test("a busca ignora acento, maiúscula e espaço repetido", () => {
  const o = [{ id: "1", nome: "Robô de conferência", detalhe: "", ligado: false }, { id: "2", nome: "ERP", detalhe: "", ligado: false }];
  assert.deepEqual(filtrarOpcoes(o, " ROBO ").map((x) => x.id), ["1"]);
  assert.equal(filtrarOpcoes(o, "  ").length, 2);
  assert.ok(mesmoNome("Robô  de Conferência", "robo de conferencia"));
});

test("criar pelo nome cadastra uma vez e sinaliza o que falta preencher", () => {
  const { cliente } = base();
  const cargo = cadastrarPeloNome(cliente, "responsavel", "  Conferente   noturno ");
  assert.deepEqual(cargo.cliente.cargos.at(-1), { id: cargo.id, nome: "Conferente noturno", custoHora: 0, pendente: true });
  assert.equal(cliente.cargos.length, 2, "não altera o cliente recebido");
  assert.deepEqual(cadastrarPeloNome(cliente, "participam", "analista"), { cliente, id: "a" });
  assert.deepEqual(cadastrarPeloNome(cliente, "sistemas", "erp"), { cliente, id: "s1" });
  const eq = cadastrarPeloNome(cliente, "recursos", "Balança");
  assert.equal(eq.cliente.recursos.at(-1)!.nome, "Balança");
  assert.equal(eq.cliente.recursos.at(-1)!.modoCusto, "hora");
});

test("R$/h exibido vem do cargo ou do valor próprio da atividade", () => {
  const cargos = base().cliente.cargos;
  assert.deepEqual(taxaExibida({ cargoId: "a", custoHoraManual: null }, cargos), { valor: 80, origem: "cargo" });
  assert.deepEqual(taxaExibida({ cargoId: "a", custoHoraManual: 95 }, cargos), { valor: 95, origem: "manual" });
  assert.deepEqual(taxaExibida({ cargoId: "sumiu", custoHoraManual: null }, cargos), { valor: null, origem: "nenhuma" });
});

test("o painel lateral e a edição no card usam a mesma caixa", () => {
  for (const c of ["PainelEtapa", "EdicaoRapida"]) assert.match(ler(c), /<VinculosAtividade /, c);
});
