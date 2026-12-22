import { test } from "node:test";
import assert from "node:assert/strict";
import { cargoPendenteAtivo, cargosPendentes, lerRascunho, rascunhoParaCenario } from "../src/lib/rascunho.ts";

// Cargo citado em [colchete] que não existe no cadastro vira Cargo Pendente (sem R$/h).

const cadastro = {
  cargos: [{ id: "c-conf", nome: "Conferente", custoHora: 30 }],
  sistemas: [],
};

test("lerRascunho: cargo em colchete ausente do cadastro é reportado como cargo a criar", () => {
  const r = lerRascunho(
    "Recebimento\n1. Descarregar o caminhão (45 min) [Operador de empilhadeira]\n2. Conferir a nota (10 min) [Conferente]",
    cadastro,
  );
  const passos = r.itens.flatMap((i) => (i.tipo === "passo" ? [i.passo] : []));
  assert.equal(passos[0].cargoId, null);
  assert.equal(passos[0].cargoNovo, "Operador de empilhadeira");
  assert.equal(passos[1].cargoId, "c-conf", "cargo existente continua vinculado");
  assert.equal(passos[1].cargoNovo ?? null, null);
});

test("cargosPendentes + rascunhoParaCenario: cargo novo entra Pendente (R$ 0) e a atividade fica vinculada", () => {
  const r = lerRascunho(
    "Recebimento\n1. Descarregar (45 min) [Operador de empilhadeira]\n2. Endereçar paletes (20 min) [operador de empilhadeira]\n3. Conferir (10 min) [Conferente]",
    cadastro,
  );
  const novos = cargosPendentes(r, cadastro);
  assert.equal(novos.length, 1, "mesmo nome (sem diferenciar caixa) vira um só cargo");
  assert.equal(novos[0].nome, "Operador de empilhadeira");
  assert.equal(novos[0].custoHora, 0);
  assert.equal(novos[0].pendente, true);

  const c = rascunhoParaCenario(r, { ...cadastro, cargos: [...cadastro.cargos, ...novos] });
  const cargoIds = c.nodes.filter((n) => n.type === "etapa").map((n) => (n.data as { cargoId: string | null }).cargoId);
  assert.deepEqual(cargoIds, [novos[0].id, novos[0].id, "c-conf"]);
});

test("backup: validarCliente preserva a marca pendente do cargo", async () => {
  const { criarCliente } = await import("../src/lib/operacoes.ts");
  const { validarCliente } = await import("../src/lib/validacao.ts");
  const cli = criarCliente("Cliente X");
  cli.cargos = [{ id: "c1", nome: "Operador", custoHora: 0, pendente: true }];
  const v = validarCliente(JSON.parse(JSON.stringify(cli)));
  assert.ok(v.ok);
  if (v.ok) assert.equal(v.valor.cargos[0].pendente, true);
});

const cadastroComSistema = { ...cadastro, sistemas: [{ id: "s-wms", nome: "WMS", logo: null, custoMensal: 0, custoPorUso: null }] };
const passosDe = (t: string) =>
  lerRascunho(t, cadastroComSistema).itens.flatMap((i) => (i.tipo === "passo" ? [i.passo] : [...i.sim, ...i.nao]));

test("colchete com nome de sistema do cadastro não vira cargo pendente", () => {
  const [p] = passosDe("Rec\n1. Lançar no [WMS] (5 min) [Fiscal]");
  assert.equal(p.cargoNovo, "Fiscal");
  assert.deepEqual(p.sistemaIds, ["s-wms"]);
  assert.equal(p.texto, "Lançar no WMS");
});

test("colchete vazio é descartado e colchete extra não fica no nome", () => {
  const [a, b] = passosDe("Rec\n1. Conferir nota (10 min) []\n2. Conferir [Conferente] [Portaria] (10 min)");
  assert.equal(a.texto, "Conferir nota");
  assert.equal(a.cargoNovo, undefined);
  assert.equal(b.cargoId, "c-conf");
  assert.doesNotMatch(b.texto, /[\[\]]/);
});

test("cargoPendenteAtivo: some quando o R$/h é preenchido", () => {
  assert.equal(cargoPendenteAtivo({ id: "a", nome: "A", custoHora: 0, pendente: true }), true);
  assert.equal(cargoPendenteAtivo({ id: "a", nome: "A", custoHora: 42, pendente: true }), false);
  assert.equal(cargoPendenteAtivo({ id: "a", nome: "A", custoHora: 0 }), false, "cargo comum com R$ 0 não é Pendente");
});
