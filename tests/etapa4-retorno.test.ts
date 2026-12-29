import test from "node:test";
import assert from "node:assert/strict";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { economiaDoProposto } from "../src/lib/painel-fluxo.ts";
import { formatarMeses, retornoDoInvestimento } from "../src/lib/retorno.ts";
import { validarCliente } from "../src/lib/validacao.ts";
import { gerarBackup, lerBackup } from "../src/lib/backup.ts";
import { criarPacote, lerPacote } from "../src/lib/compartilhar.ts";
import { duplicarFluxo, removerProposto } from "../src/lib/operacoes.ts";
import { readFileSync } from "node:fs";
import { expandirPtBR } from "./fontePtBR.ts";

const nb = (s: string) => s.replace(/ /g, " ");
const base = () => { const c = criarDadosExemplo().clientes[0]; return { c, f: c.fluxos[0] }; };

test("Etapa 4 payback: investimento ÷ economia mensal; sem dado ou sem economia não inventa número", () => {
  assert.deepEqual(retornoDoInvestimento(undefined, 8980), { estado: "sem-investimento" });
  assert.deepEqual(retornoDoInvestimento(0, 8980), { estado: "sem-investimento" });
  assert.deepEqual(retornoDoInvestimento(NaN, 8980), { estado: "sem-investimento" });
  assert.deepEqual(retornoDoInvestimento(-5, 8980), { estado: "sem-investimento" });
  assert.deepEqual(retornoDoInvestimento(50000, 0), { estado: "sem-economia", investimento: 50000 });
  assert.deepEqual(retornoDoInvestimento(50000, -100), { estado: "sem-economia", investimento: 50000 });
  const r = retornoDoInvestimento(53880, 8980);
  assert.equal(r.estado, "ok");
  if (r.estado === "ok") assert.equal(r.meses, 6);
});

test("Etapa 4 payback: texto em meses arredonda para cima e trata menos de 1 mês", () => {
  assert.equal(formatarMeses(0.4), "menos de 1 mês");
  assert.equal(formatarMeses(1), "1 mês");
  assert.equal(formatarMeses(6), "6 meses");
  assert.equal(formatarMeses(50000 / 8980), "5,6 meses");
  assert.equal(formatarMeses(12.01), "12,1 meses");
  assert.equal(formatarMeses(NaN), "—");
});

test("Etapa 4 payback — REGRESSÃO: totais do motor e do comparativo idênticos com e sem investimento", () => {
  const { c, f } = base();
  const sem = { a: resumoCenario(f.atual, c), p: resumoCenario(f.proposto!, c), cmp: compararCenarios(f.atual, f.proposto!, c) };
  f.investimentoUnico = 123456;
  const com = { a: resumoCenario(f.atual, c), p: resumoCenario(f.proposto!, c), cmp: compararCenarios(f.atual, f.proposto!, c) };
  assert.deepEqual(com, sem);
  const perto = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-6, `${x} ≠ ${y}`);
  perto(sem.a.totalMensal, 15980);
  perto(sem.p.totalMensal, 7000);
  perto(economiaDoProposto(sem.a.totalMensal, sem.p.totalMensal).mensal, 8980);
});

test("Etapa 4 payback: o exemplo (R$ 8.980/mês) devolve o retorno esperado", () => {
  const { c, f } = base();
  const e = economiaDoProposto(resumoCenario(f.atual, c).totalMensal, resumoCenario(f.proposto!, c).totalMensal);
  const r = retornoDoInvestimento(50000, e.mensal);
  assert.equal(r.estado === "ok" && nb(formatarMeses(r.meses)), "5,6 meses");
});

test("Etapa 4 payback: validação preserva valor válido com Proposto e descarta o resto", () => {
  const { c, f } = base();
  const com = (v: unknown, proposto = true) => {
    const x = structuredClone(c) as Record<string, unknown>;
    const fl = (x.fluxos as Record<string, unknown>[])[0];
    fl.investimentoUnico = v;
    if (!proposto) fl.proposto = null;
    const r = validarCliente(x);
    assert.ok(r.ok);
    return r.ok ? r.valor.fluxos[0].investimentoUnico : "erro";
  };
  assert.equal(com(50000), 50000);
  assert.equal(com(0), undefined);
  assert.equal(com(-1), undefined);
  assert.equal(com("50000"), undefined);
  assert.equal(com(NaN), undefined);
  assert.equal(com(1e13), undefined);
  assert.equal(com(50000, false), undefined, "sem Proposto não há investimento");
  assert.ok(f.proposto);
});

test("Etapa 4 payback: backup ida e volta preserva o investimento; dados antigos (sem o campo) seguem válidos", () => {
  const { c, f } = base();
  f.investimentoUnico = 75000.5;
  const r = lerBackup(JSON.stringify(gerarBackup([c], "tudo")));
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.valor[0].fluxos[0].investimentoUnico, 75000.5);
  const antigo = base().c;
  const r2 = lerBackup(JSON.stringify(gerarBackup([antigo], "tudo")));
  assert.ok(r2.ok);
  if (r2.ok) assert.equal("investimentoUnico" in r2.valor[0].fluxos[0], false);
});

test("Etapa 4 payback: pacote sem custos nunca leva o investimento (arquivo e leitura adulterada); pacote completo leva", () => {
  const { c, f } = base();
  f.investimentoUnico = 98765;
  const leve = criarPacote(c, f.id, { semCustos: true });
  assert.doesNotMatch(JSON.stringify(leve), /investimentoUnico|98765/);
  const adulterado = structuredClone(leve) as unknown as { cliente: { fluxos: Record<string, unknown>[] } };
  adulterado.cliente.fluxos[0].investimentoUnico = 98765;
  const lido = lerPacote(adulterado);
  assert.ok(lido.ok);
  if (lido.ok) assert.equal(lido.valor.fluxo.investimentoUnico, undefined);
  const completo = criarPacote(c, f.id, {});
  assert.match(JSON.stringify(completo), /"investimentoUnico":98765/);
});

test("Etapa 4 payback: excluir o Proposto remove o investimento; duplicar o fluxo o mantém", () => {
  const { f } = base();
  f.investimentoUnico = 10000;
  assert.equal(duplicarFluxo(f).investimentoUnico, 10000);
  const sem = removerProposto(f);
  assert.equal(sem.proposto, null);
  assert.equal("investimentoUnico" in sem, false);
});

test("Etapa 4 payback: UI — campo só na tela do Comparativo, bloco de retorno no Comparativo (tela e relatório)", () => {
  const wf = readFileSync("src/components/WorkflowCanvas.tsx", "utf8");
  assert.match(wf, /<InvestimentoUnico cliente=\{cliente\} fluxo=\{fluxo\} \/>\s*<Comparativo/);
  const rel = readFileSync("src/components/RelatorioConsultoria.tsx", "utf8");
  assert.doesNotMatch(rel, /InvestimentoUnico/, "o campo de edição não entra no relatório impresso");
  const cmp = expandirPtBR(readFileSync("src/components/Comparativo.tsx", "utf8"));
  assert.match(cmp, /data-testid="comparativo-retorno"/);
  assert.match(cmp, /Não considera prazo de implantação, desconto nem inflação/);
});
