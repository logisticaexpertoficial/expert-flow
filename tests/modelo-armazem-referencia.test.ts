import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gerarBackup, lerBackup, mesclarClientes } from "../src/lib/backup.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { tipoDoNo } from "../src/lib/elementos.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { criarClienteModeloArmazemReferencia, NOME_MODELO_ARMAZEM_REFERENCIA } from "../src/lib/modeloArmazemReferencia.ts";
import { erroReferencia } from "../src/lib/subprocessos.ts";
import { validarCliente } from "../src/lib/validacao.ts";
import type { Cenario } from "../src/lib/tipos.ts";

const cliente = criarClienteModeloArmazemReferencia();
const cenarios = (c = cliente): [string, Cenario][] =>
  c.fluxos.flatMap((f) => [[`${f.nome} (atual)`, f.atual] as [string, Cenario], ...(f.proposto ? [[`${f.nome} (proposto)`, f.proposto] as [string, Cenario]] : [])]);

test("modelo de referência de armazém: estrutura válida e nome oficial", () => {
  const r = validarCliente(cliente);
  assert.ok(r.ok, r.ok ? "" : r.erros.join("\n"));
  assert.equal(cliente.nome, NOME_MODELO_ARMAZEM_REFERENCIA);
  assert.ok(cliente.id.startsWith("cli-modelo-armazem-ref-"));
  assert.ok(!cliente.nome.includes("[TESTE]"));
});

test("modelo de referência de armazém: 8 fluxos essenciais + agregador, com premissas operacionais", () => {
  const nomes = cliente.fluxos.map((f) => f.nome);
  for (const chave of ["Recebimento", "Armazenagem","Reabastecimento", "Separação", "Embalagem", "Expedição", "Inventário cíclico", "Devoluções"]) {
    assert.ok(nomes.some((n) => n.includes(chave)), `falta o fluxo ${chave}`);
  }
  assert.equal(cliente.fluxos.length, 9);
  for (const f of cliente.fluxos) assert.match(f.premissas, /Boas práticas|Visão agregada do ciclo do pedido/, f.nome);
  assert.ok(cliente.fluxos.filter((f) => f.proposto).length >= 2, "Proposto em ao menos 2 fluxos-chave");
});

test("modelo de referência de armazém: cargos e sistemas cadastrados e usados", () => {
  assert.equal(cliente.cargos.length, 8);
  assert.ok(cliente.cargos.every((c) => c.custoHora > 0));
  for (const nome of ["WMS", "ERP", "Coletor RF", "TMS", "Planilha"]) assert.ok(cliente.sistemas.some((s) => s.nome.includes(nome)), nome);
  const cargosUsados = new Set(cenarios().flatMap(([, c]) => c.nodes.map((n) => n.data.cargoId)));
  for (const c of cliente.cargos) assert.ok(cargosUsados.has(c.id), `cargo sem uso: ${c.nome}`);
  const ids = new Set(cliente.cargos.map((c) => c.id));
  const sis = new Set(cliente.sistemas.map((s) => s.id));
  for (const [nome, c] of cenarios())
    for (const n of c.nodes) {
      if (n.data.cargoId) assert.ok(ids.has(n.data.cargoId), `${nome}: cargo inexistente`);
      for (const s of n.data.sistemaIds) assert.ok(sis.has(s), `${nome}: sistema inexistente`);
    }
});

test("modelo de referência de armazém: todo cenário tem Início, Fim, Decisão (exceto agregador), raias e ligações válidas", () => {
  for (const [nome, c] of cenarios()) {
    const tipos = c.nodes.map(tipoDoNo);
    assert.equal(tipos.filter((t) => t === "inicio").length, 1, nome);
    assert.equal(tipos.filter((t) => t === "fim").length, 1, nome);
    assert.ok(tipos.includes("raia"), `${nome}: sem raias`);
    if (!nome.includes("Ciclo do pedido")) assert.ok(tipos.includes("decisao"), `${nome}: sem decisão`);
    const ids = new Set(c.nodes.map((n) => n.id));
    for (const e of c.edges) assert.ok(ids.has(e.source) && ids.has(e.target), `${nome}: ligação solta ${e.id}`);
    // Decisões têm exatamente as saídas Sim e Não.
    for (const d of c.nodes.filter((n) => tipoDoNo(n) === "decisao")) {
      const rotulos = c.edges.filter((e) => e.source === d.id).map((e) => e.data?.rotulo).sort();
      assert.deepEqual(rotulos, ["Não", "Sim"], `${nome}: ${d.data.label}`);
    }
    // Toda atividade está dentro de uma raia de área.
    for (const n of c.nodes.filter((n) => tipoDoNo(n) === "etapa" || tipoDoNo(n) === "subprocesso")) {
      if (tipoDoNo(n) === "etapa") assert.ok(n.raiaId, `${nome}: ${n.data.label} fora de raia`);
    }
  }
});

test("modelo de referência de armazém: custos mensais > 0 e Proposto mais barato que o Atual", () => {
  for (const f of cliente.fluxos) {
    const atual = resumoCenario(f.atual, cliente, undefined, "atual");
    assert.ok(atual.pessoasMensal > 0 && atual.totalMensal > 0, f.nome);
    assert.deepEqual(atual.avisosSubprocessos, [], f.nome);
    if (f.proposto) {
      const prop = resumoCenario(f.proposto, cliente, undefined, "proposto");
      assert.ok(prop.totalMensal < atual.totalMensal, `${f.nome}: Proposto deveria economizar`);
    }
  }
});

test("modelo de referência de armazém: agregador aponta para os fluxos sem ciclos", () => {
  const ciclo = cliente.fluxos.find((f) => f.nome.includes("Ciclo do pedido"))!;
  const subs = ciclo.atual.nodes.filter((n) => n.type === "subprocesso");
  assert.equal(subs.length, 6);
  for (const s of subs) {
    assert.ok(s.data.fluxoRefId);
    assert.equal(erroReferencia(cliente, ciclo.id, s.data.fluxoRefId!), null, s.data.label);
  }
  const r = resumoCenario(ciclo.atual, cliente, undefined, "atual");
  assert.equal(r.subprocessos.length, 6);
});

test("modelo de referência de armazém: agregador conta a mensalidade de cada sistema uma única vez", () => {
  const ciclo = cliente.fluxos.find((f) => f.nome.includes("Ciclo do pedido"))!;
  const refs = ciclo.atual.nodes.filter((n) => n.type === "subprocesso").map((n) => cliente.fluxos.find((f) => f.id === n.data.fluxoRefId)!);
  for (const [nome, cen] of [["atual", ciclo.atual], ["proposto", ciclo.proposto!]] as const) {
    const r = resumoCenario(cen, cliente, undefined, nome);
    const filhos = refs.map((f) => resumoCenario(nome === "proposto" ? (f.proposto ?? f.atual) : f.atual, cliente, undefined, nome));
    // Sem duplicatas e igual à soma das mensalidades dos sistemas distintos.
    const ids = r.sistemasConsolidados.map((s) => s.id);
    assert.equal(new Set(ids).size, ids.length);
    const unicos = new Set(filhos.flatMap((f) => f.sistemasConsolidados.map((s) => s.id)));
    assert.deepEqual(new Set(ids), unicos, nome);
    const esperado = cliente.sistemas.filter((s) => unicos.has(s.id)).reduce((s, x) => s + x.custoMensal, 0);
    assert.equal(r.sistemasMensal, esperado, nome);
    // WMS aparece nos 6 subprocessos, mas entra 1× no agregador.
    const wms = cliente.sistemas.find((s) => s.nome === "WMS")!;
    assert.equal(filhos.filter((f) => f.sistemasConsolidados.some((s) => s.id === wms.id)).length, 6);
    assert.ok(r.sistemasMensal < filhos.reduce((s, f) => s + f.sistemasMensal, 0), nome);
    // Pessoas e uso seguem a soma integral dos subprocessos.
    const soma = (k: "pessoasMensal" | "usoMensal") => filhos.reduce((s, f) => s + f[k], 0);
    assert.ok(Math.abs(r.pessoasMensal - soma("pessoasMensal")) < 1e-6);
    assert.ok(Math.abs(r.usoMensal - soma("usoMensal")) < 1e-6);
    assert.ok(Math.abs(r.totalMensal - (r.pessoasMensal + r.usoMensal + r.sistemasMensal + r.equipamentosMensal)) < 1e-6);
    // Equipamentos: 1× por recurso na árvore (sem repetir quem aparece em vários subprocessos).
    const idsRec = r.recursosConsolidados.map((x) => x.id);
    assert.equal(new Set(idsRec).size, idsRec.length);
    assert.ok(r.equipamentosMensal <= filhos.reduce((s, f) => s + f.equipamentosMensal, 0) + 1e-6, nome);
  }
  // Valores do doc (docs/modelo-armazem-referencia.md), arredondados ao real. v0.5.6: + 22.168 de equipamentos
  // (sem equipamentos, os mesmos 118.237 / 91.527 da v0.5.5).
  const ra = resumoCenario(ciclo.atual, cliente, undefined, "atual");
  const rp = resumoCenario(ciclo.proposto!, cliente, undefined, "proposto");
  assert.equal(Math.round(ra.totalMensal), 140406);
  assert.equal(Math.round(rp.totalMensal), 113695);
  assert.equal(Math.round(ra.equipamentosMensal), 22168);
  assert.equal(Math.round(ra.totalMensal - ra.equipamentosMensal), 118237);
  assert.equal(Math.round(rp.totalMensal - rp.equipamentosMensal), 91527);
});

test("modelo de referência de armazém: backup round-trip e fixture importável", () => {
  const texto = JSON.stringify(gerarBackup([cliente], "cliente"));
  const r = lerBackup(texto);
  assert.ok(r.ok);
  assert.deepEqual(r.valor, [cliente]);
  const fixture = lerBackup(readFileSync("tests/fixtures/modelo-armazem-referencia.json", "utf8"));
  assert.ok(fixture.ok, fixture.ok ? "" : fixture.erros.join("\n"));
  assert.equal(fixture.valor[0].nome, NOME_MODELO_ARMAZEM_REFERENCIA);
  assert.equal(fixture.valor[0].fluxos.length, 9);
  // Só ids gerados e datas podem diferir. Se falhar, rode scripts/gerar-modelo-referencia-armazem.ts.
  const comparavel = (valor: unknown) =>
    JSON.parse(
      JSON.stringify(valor)
        .replace(/"((?:cli|flx)-[a-z-]+)-[a-z0-9]{12,}"/g, '"$1"')
        .replace(/"\d{4}-\d\d-\d\dT[\d:.]+Z"/g, '"data"'),
    );
  assert.deepEqual(comparavel(fixture.valor[0]), comparavel(cliente));
});

test("modelo de referência de armazém: é adicional ao exemplo clínico e nunca sobrescreve", () => {
  const exemplo = criarDadosExemplo().clientes;
  const m1 = mesclarClientes(exemplo, [criarClienteModeloArmazemReferencia()]);
  assert.equal(m1.clientes.length, 2);
  assert.equal(m1.clientes[0].nome, "Clínica Exemplo");
  // Carregar duas vezes gera dois clientes independentes (ids novos).
  const m2 = mesclarClientes(m1.clientes, [criarClienteModeloArmazemReferencia()]);
  assert.equal(m2.clientes.length, 3);
  assert.equal(m2.comoCopia, 0);
  // Mesmo o mesmo objeto importado duas vezes entra como cópia, com subprocessos remapeados.
  const m3 = mesclarClientes(m2.clientes, [m2.clientes[2]]);
  const copia = m3.clientes[3];
  assert.notEqual(copia.id, m2.clientes[2].id);
  const ids = new Set(copia.fluxos.map((f) => f.id));
  for (const n of copia.fluxos.flatMap((f) => f.atual.nodes).filter((n) => n.type === "subprocesso")) assert.ok(ids.has(n.data.fluxoRefId!));
});
