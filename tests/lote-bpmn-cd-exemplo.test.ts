import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { lerBackup } from "../src/lib/backup.ts";
import { compararTiposAtividade, consolidarCenario } from "../src/lib/consolidado.ts";
import { ehAtividade, tipoDoNo } from "../src/lib/elementos.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { adicionarModeloAoCliente, criarClienteDeModelo, modelo } from "../src/lib/modelos.ts";
import { useBlueprint } from "../src/lib/store.ts";
import { ehTipoAtividade } from "../src/lib/tipoAtividade.ts";
import type { Cenario } from "../src/lib/tipos.ts";

const cliente = criarClienteDeModelo("cd-exemplo");
const [fluxo] = cliente.fluxos;
const { atual, proposto } = fluxo;
assert.ok(proposto);
const cenarios = [atual, proposto];

test("CD Exemplo: catálogo de armazém, nomes exatos e premissas marcadas", () => {
  const m = modelo("cd-exemplo");
  assert.equal(m.area, "Armazém");
  assert.equal(m.nome, "CD Exemplo — Recebimento e armazenagem");
  assert.equal(m.referencia, undefined);
  assert.match(m.descricao, /Referência de boas práticas de armazenagem\.$/);
  assert.equal(cliente.nome, "CD Exemplo");
  assert.equal(cliente.fluxos.length, 1);
  assert.equal(fluxo.nome, "Recebimento e armazenagem");
  assert.ok(fluxo.premissas.startsWith("Valores de exemplo para demonstração — revisar antes de usar com cliente."));
  assert.match(fluxo.premissas, /Referência de boas práticas de armazenagem: receber, verificar e transferir o produto ao estoque\./);
});

test("CD Exemplo: quatro fases na ordem, com Sim e Não convergindo na entrada", () => {
  for (const cenario of cenarios) {
    const fases = cenario.nodes.filter((n) => tipoDoNo(n) === "raia").sort((a, b) => a.position.y - b.position.y);
    assert.deepEqual(fases.map((n) => n.data.label), [
      "Portaria e agendamento", "Recebimento físico", "Entrada no sistema", "Armazenagem (putaway)",
    ]);
    assert.ok(fases.every((n) => n.data.raiaTipo === "area"));
    const decisoes = cenario.nodes.filter((n) => tipoDoNo(n) === "decisao");
    assert.deepEqual(decisoes.map((n) => n.data.label), ["Divergência?"]);
    const ramos = cenario.edges.filter((e) => e.source === decisoes[0].id);
    assert.deepEqual(ramos.map((e) => e.data?.rotulo).sort(), ["Não", "Sim"]);
    const sim = ramos.find((e) => e.data?.rotulo === "Sim")!;
    const nao = ramos.find((e) => e.data?.rotulo === "Não")!;
    assert.equal(cenario.nodes.find((n) => n.id === sim.target)?.raiaId, fases[1].id);
    assert.equal(cenario.nodes.find((n) => n.id === nao.target)?.raiaId, fases[2].id);
    assert.ok(cenario.edges.some((e) => e.source === sim.target && e.target === nao.target));
    for (const tipo of ["inicio", "fim"]) assert.equal(cenario.nodes.filter((n) => tipoDoNo(n) === tipo).length, 1);
  }
});

function sistemasUsados(cenario: Cenario) {
  const ids = new Set(cenario.nodes.filter(ehAtividade).flatMap((n) => n.data.sistemaIds));
  return cliente.sistemas.filter((s) => ids.has(s.id)).map((s) => s.nome);
}

test("CD Exemplo: cargos cadastrados e WMS e Coletor usados somente no Proposto", () => {
  assert.deepEqual(cliente.cargos.map((c) => c.nome).sort(), [
    "Assistente administrativo", "Conferente", "Líder de recebimento", "Operador de empilhadeira", "Porteiro",
  ]);
  assert.deepEqual(sistemasUsados(atual), ["ERP", "Planilha"]);
  assert.deepEqual(sistemasUsados(proposto), ["ERP", "WMS", "Coletor de dados (RF/código de barras)"]);
  assert.equal(cliente.sistemas.length, 4);
  for (const cenario of cenarios) {
    const atividades = cenario.nodes.filter(ehAtividade);
    assert.deepEqual(new Set(atividades.map((n) => n.data.cargoId)), new Set(cliente.cargos.map((c) => c.id)));
    for (const { data } of atividades) {
      assert.ok(data.sistemaIds.every((id) => cliente.sistemas.some((s) => s.id === id)), data.label);
      assert.ok(data.frequenciaMensal > 0 && (data.modo === "automatica" || data.tempoMinutos > 0), data.label);
      assert.ok(ehTipoAtividade(data.tipoAtividade), data.label);
    }
  }
  assert.equal(atual.nodes.find((n) => n.data.label.includes("e-mail"))?.data.tipoAtividade, "envio");
  assert.equal(proposto.nodes.find((n) => n.data.label.startsWith("Receber ASN"))?.data.tipoAtividade, "recebimento");
});

test("CD Exemplo: cada carga gera ids novos e a inclusão preserva os clientes existentes", () => {
  const exemplo = criarDadosExemplo();
  assert.deepEqual(exemplo.clientes.map((c) => c.nome), ["Clínica Exemplo"]);
  const existentes = structuredClone(exemplo.clientes);
  const novo = criarClienteDeModelo("cd-exemplo");
  assert.notEqual(novo.id, cliente.id);
  assert.notEqual(novo.fluxos[0].id, fluxo.id);
  assert.equal(modelo("cd-exemplo").somenteClienteNovo, true);
  assert.throws(() => adicionarModeloAoCliente(exemplo.clientes[0], "cd-exemplo"), /cliente novo/);

  useBlueprint.setState({ dados: exemplo });
  const { definirClientes } = useBlueprint.getState();
  definirClientes((cs) => [...cs, cliente]);
  definirClientes((cs) => [...cs, novo]);
  assert.deepEqual(useBlueprint.getState().dados?.clientes, [...existentes, cliente, novo]);
  assert.deepEqual(exemplo.clientes, existentes);
});

test("CD Exemplo: fixture importa com os dois cenários e seus tipos explícitos", () => {
  const texto = readFileSync(new URL("./fixtures/modelo-cd-exemplo.json", import.meta.url), "utf8");
  const r = lerBackup(texto);
  assert.ok(r.ok, r.ok ? "" : r.erros.join("\n"));
  assert.equal(r.valor.length, 1);
  const [importado] = r.valor;
  assert.equal(importado.nome, cliente.nome);
  assert.equal(importado.exemplo, true);
  assert.equal(importado.origemModelo, "cd-exemplo");
  assert.deepEqual(importado.cargos.map((c) => ({ ...c, exemplo: true })), cliente.cargos);
  assert.deepEqual(importado.sistemas.map((s) => ({ ...s, exemplo: true })), cliente.sistemas);
  assert.deepEqual(importado.recursos, cliente.recursos);
  assert.equal(importado.fluxos.length, 1);
  const f = importado.fluxos[0];
  assert.equal(f.nome, fluxo.nome);
  assert.equal(f.premissas, fluxo.premissas);
  assert.deepEqual(f.atual, atual);
  assert.deepEqual(f.proposto, proposto);
});

test("CD Exemplo: consolidado mostra economia e avanço de Manual para Sistema/Automática", () => {
  const a = consolidarCenario(atual, cliente, { cenario: proposto, nome: "proposto" });
  const p = consolidarCenario(proposto, cliente);
  assert.equal(a.estadoDados, "completo");
  assert.equal(p.estadoDados, "completo");
  assert.ok(p.totalMensal > 0 && p.totalMensal < a.totalMensal);
  assert.ok(a.comparacao && a.comparacao.economiaMensal > 0);

  const tipos = compararTiposAtividade(atual, proposto);
  assert.ok(tipos.proposto);
  assert.equal(tipos.atual.sugeridos + tipos.proposto.sugeridos, 0);
  assert.equal(tipos.atual.manual, 6);
  assert.equal(tipos.atual.sistemaOuAutomatica, 2);
  assert.equal(tipos.proposto.manual, 2);
  assert.equal(tipos.proposto.sistemaOuAutomatica, 6);
});
