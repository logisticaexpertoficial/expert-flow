import assert from "node:assert/strict";
import { test } from "node:test";
import { atividadesDoCenario, resumoCenario } from "../src/lib/custos.ts";
import { consolidarCenario } from "../src/lib/consolidado.ts";
import {
  adicionarEssenciaisAoCliente,
  adicionarModeloAoCliente,
  criarClienteDeModelo,
  criarClienteEssenciais,
  MODELOS,
  MODELOS_ESSENCIAIS,
  NOME_PACOTE_ESSENCIAIS,
  resumoEssenciais,
  resumoModelo,
} from "../src/lib/modelos.ts";
import { validarCliente } from "../src/lib/validacao.ts";
import type { Cliente } from "../src/lib/tipos.ts";

// v0.6.0: templates 80/20 de logística, Gente multi na edição rápida e card consolidado.

// ---------- A) Templates ----------

test("essenciais: 5 frentes na ordem do armazém, antes dos demais modelos", () => {
  assert.deepEqual(
    MODELOS_ESSENCIAIS.map((m) => m.id),
    ["recebimento", "armazenagem", "picking", "inventario", "expedicao"],
  );
  assert.deepEqual(MODELOS.slice(0, 5).map((m) => m.id), MODELOS_ESSENCIAIS.map((m) => m.id));
});

test("essenciais: cada frente é válida, marcada como exemplo, pré-vinculada (gente, recursos, sistemas) e economiza", () => {
  for (const m of MODELOS_ESSENCIAIS) {
    const c = criarClienteDeModelo(m.id);
    const v = validarCliente(JSON.parse(JSON.stringify(c)));
    assert.ok(v.ok, `${m.id}: ${!v.ok && v.erros.join("; ")}`);
    assert.equal(c.fluxos.length, 1, m.id);
    const f = c.fluxos[0];
    assert.equal(f.exemplo, true, m.id);
    assert.ok(f.proposto, `${m.id}: sem proposto`);
    const ats = atividadesDoCenario(f.atual);
    assert.ok(ats.length >= 5 && ats.length <= 8, `${m.id}: ${ats.length} atividades`);
    for (const n of ats) assert.ok(n.data.cargoId, `${m.id}/${n.id}: sem responsável`);
    assert.ok(ats.some((n) => (n.data.envolvidosIds ?? []).length > 0), `${m.id}: nenhuma atividade com envolvidos`);
    assert.ok(ats.some((n) => (n.data.recursoIds ?? []).length > 0), `${m.id}: nenhuma atividade com recursos`);
    assert.ok(ats.some((n) => (n.data.sistemaIds ?? []).length > 0), `${m.id}: nenhuma atividade com sistemas`);
    assert.ok(c.recursos.length > 0, `${m.id}: cadastro de recursos vazio`);
    // Envolvido nunca repete o responsável; todo vínculo aponta para cadastro existente.
    for (const n of ats) {
      assert.ok(!(n.data.envolvidosIds ?? []).includes(n.data.cargoId!), `${m.id}: envolvido = responsável`);
      for (const e of n.data.envolvidosIds ?? []) assert.ok(c.cargos.some((x) => x.id === e), `${m.id}: envolvido órfão`);
      for (const r of n.data.recursoIds ?? []) assert.ok(c.recursos.some((x) => x.id === r), `${m.id}: recurso órfão`);
    }
    const r = resumoModelo(m.id);
    assert.ok(r.atualMensal > 10_000, `${m.id}: custo pequeno demais (${r.atualMensal})`);
    assert.ok((r.economiaMensal ?? 0) > 0, `${m.id}: sem economia`);
    assert.ok(r.recursos > 0 && r.sistemas > 0 && r.cargos > 0, m.id);
  }
});

test("essenciais: números de referência (R$/mês, Atual)", () => {
  const ref = { recebimento: 38491, armazenagem: 28088, picking: 70586, inventario: 28389, expedicao: 33197 } as const;
  for (const [id, v] of Object.entries(ref)) assert.equal(Math.round(resumoModelo(id as keyof typeof ref).atualMensal), v, id);
});

test("modelos antigos preservados: armazém de referência e PCP mantêm o total", () => {
  assert.equal(Math.round(resumoModelo("armazem").atualMensal), 140406);
  assert.equal(resumoModelo("pcp").atualMensal, 15192.5);
});

test("pacote essenciais: novo cliente com as 5 frentes; adicionar ao cliente atual não duplica cadastro", () => {
  const c = criarClienteEssenciais();
  assert.equal(c.nome, NOME_PACOTE_ESSENCIAIS);
  assert.equal(c.fluxos.length, 5);
  assert.ok(validarCliente(JSON.parse(JSON.stringify(c))).ok);
  const nomes = c.cargos.map((x) => x.nome);
  assert.equal(new Set(nomes).size, nomes.length, "cargos repetidos");
  const p = resumoEssenciais();
  assert.equal(p.fluxos, 5);
  assert.equal(Math.round(p.economiaMensal), 29538);

  const base = criarClienteDeModelo("pcp");
  const { cliente, fluxoId } = adicionarEssenciaisAoCliente(base);
  assert.ok(cliente.fluxos.slice(base.fluxos.length).every((fluxo) => !fluxo.exemplo));
  assert.equal(cliente.fluxos.length, base.fluxos.length + 5);
  assert.equal(fluxoId, cliente.fluxos[base.fluxos.length].id);
  assert.ok(validarCliente(JSON.parse(JSON.stringify(cliente))).ok);
  // Somar uma frente a um cliente que já a tem não cria cargo repetido.
  const dup = adicionarModeloAoCliente(c, "picking").cliente;
  assert.equal(new Set(dup.cargos.map((x) => x.nome)).size, dup.cargos.length);
});

// ---------- B) Gente multi ----------

// ---------- C) Consolidado ----------

test("consolidado: bate com o resumo do fluxo e as 3 parcelas fecham o total", () => {
  const c: Cliente = criarClienteDeModelo("recebimento");
  const f = c.fluxos[0];
  const r = resumoCenario(f.atual, c);
  const k = consolidarCenario(f.atual, c, { cenario: f.proposto!, nome: "proposto" });
  assert.equal(k.totalMensal, r.totalMensal);
  assert.equal(k.horasMes, r.horasMes);
  assert.equal(k.atividades, r.etapas.length);
  const soma = k.parcelas.gente + k.parcelas.recursos + k.parcelas.sistemas;
  assert.ok(Math.abs(soma - k.totalMensal) < 1e-6);
  assert.equal(k.cicloMinutos, r.etapas.reduce((s, e) => s + e.tempoMinutos, 0));
  assert.ok(k.cicloMinutos > 0);
  assert.equal(k.comparacao?.aberto, "atual");
  assert.equal(Math.round(k.comparacao!.economiaMensal), 4262);

  const kp = consolidarCenario(f.proposto!, c, { cenario: f.atual, nome: "atual" });
  assert.equal(kp.comparacao?.aberto, "proposto");
  assert.equal(Math.round(kp.comparacao!.economiaMensal), 4262);
  assert.ok(kp.totalMensal < k.totalMensal);
});

test("consolidado: sem outro cenário não compara; cenário vazio zera", () => {
  const c = criarClienteDeModelo("inventario");
  assert.equal(consolidarCenario(c.fluxos[0].atual, c).comparacao, null);
  const vazio = consolidarCenario({ nodes: [], edges: [] } as never, c);
  assert.equal(vazio.atividades, 0);
  assert.equal(vazio.totalMensal, 0);
});

test("consolidado: armazém de referência (com subprocessos) inclui a árvore", () => {
  const c = criarClienteDeModelo("armazem");
  const f = c.fluxos.find((x) => x.atual.nodes.some((n) => n.type === "subprocesso")) ?? c.fluxos[0];
  const k = consolidarCenario(f.atual, c);
  assert.equal(k.totalMensal, resumoCenario(f.atual, c).totalMensal);
});
