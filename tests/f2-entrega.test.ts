import { test } from "node:test";
import assert from "node:assert/strict";
import {
  codigoDoHash,
  criarPacote,
  decodificarPacote,
  fluxosNecessarios,
  lerPacote,
  lerPacoteTexto,
  linkCompartilhamento,
  nomeArquivoCompartilhamento,
} from "../src/lib/compartilhar.ts";
import { compararCenarios, } from "../src/lib/comparativo.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { focoLente, resumoLente, subprocessoTemCargo } from "../src/lib/lente.ts";
import { adicionarModeloAoCliente, criarClienteDeModelo, MODELOS, resumoModelo } from "../src/lib/modelos.ts";
import { HORAS_FTE_MES, resumoExecutivo } from "../src/lib/relatorio.ts";
import { subprocessosTabela } from "../src/lib/tabela.ts";
import { validarCliente } from "../src/lib/validacao.ts";
import type { Cliente } from "../src/lib/tipos.ts";

// F2: compartilhamento só-leitura, modelos por área, relatório executivo, subprocessos na tabela/lente.

const armazem = () => criarClienteDeModelo("armazem");
const ciclo = (c: Cliente) => c.fluxos[c.fluxos.length - 1];

// ---------- Modelos por área ----------

test("modelos: os 9 modelos existem, são válidos, marcados como exemplo e economia positiva", () => {
  assert.deepEqual(MODELOS.map((m) => m.id).sort(), ["armazem", "armazenagem", "cd-exemplo", "devolucoes", "expedicao", "inventario", "pcp", "picking", "recebimento"]);
  for (const m of MODELOS) {
    const c = criarClienteDeModelo(m.id);
    const v = validarCliente(JSON.parse(JSON.stringify(c)));
    assert.ok(v.ok, `${m.id}: ${!v.ok && v.erros.join("; ")}`);
    assert.equal(c.exemplo, true, m.id);
    assert.equal(c.origemModelo, m.id);
    assert.doesNotMatch(c.nome, /\[(MODELO|TESTE)\]/);
    for (const f of c.fluxos) assert.equal(f.exemplo, true, f.nome);
    const r = resumoModelo(m.id);
    assert.ok(r.atualMensal > 0, `${m.id}: Atual sem custo`);
    assert.ok((r.economiaMensal ?? 0) > 0, `${m.id}: sem economia`);
    // Cada cargo/sistema do modelo é usado por alguma atividade.
    const nos = c.fluxos.flatMap((f) => [...f.atual.nodes, ...(f.proposto?.nodes ?? [])]);
    for (const cg of c.cargos) assert.ok(nos.some((n) => n.data.cargoId === cg.id || (n.data.envolvidosIds ?? []).includes(cg.id)), `${m.id}: cargo ${cg.id} sem uso`);
  }
});

test("modelos: números conhecidos (PCP e armazém) não mudaram", () => {
  const pcp = resumoModelo("pcp");
  assert.equal(Math.round(pcp.atualMensal * 100) / 100, 15192.5);
  assert.equal(Math.round(pcp.economiaMensal! * 100) / 100, 4338.5);
  const a = resumoModelo("armazem");
  // v0.5.6: 118.237 (pessoas + sistemas) + 22.168,41 de equipamentos dimensionados (3 empilhadeiras,
  // 4 paleteiras, impressora; docas próprias a R$ 0/h) que agora entram no total do fluxo.
  assert.equal(Math.round(a.atualMensal), 140406);
  assert.equal(a.fluxos, 9);
});

test("modelos: adicionar ao cliente não sobrescreve cargos/sistemas e usa ids novos a cada vez", () => {
  const base = criarClienteDeModelo("pcp");
  const meu = { ...base, cargos: base.cargos.map((c) => ({ ...c, custoHora: c.custoHora + 1 })) };
  const r1 = adicionarModeloAoCliente(meu, "pcp");
  for (const c of meu.cargos) assert.equal(r1.cliente.cargos.find((x) => x.id === c.id)!.custoHora, c.custoHora);
  assert.equal(r1.cliente.cargos.length, meu.cargos.length);
  assert.equal(r1.cliente.fluxos.length, meu.fluxos.length + 1);
  const r2 = adicionarModeloAoCliente(r1.cliente, "pcp");
  const ids = r2.cliente.fluxos.map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length, "ids de fluxo repetidos");
  assert.ok(r2.cliente.fluxos.some((f) => f.id === r2.fluxoId));
  assert.ok(validarCliente(JSON.parse(JSON.stringify(r2.cliente))).ok);
  // Armazém: subprocessos apontam para fluxos que existem no mesmo cliente.
  const a = adicionarModeloAoCliente(r2.cliente, "armazem").cliente;
  const idsA = new Set(a.fluxos.map((f) => f.id));
  for (const f of a.fluxos)
    for (const n of f.atual.nodes) if (n.type === "subprocesso") assert.ok(idsA.has(n.data.fluxoRefId!));
  // Entrada não foi mutada.
  assert.equal(meu.fluxos.length, base.fluxos.length);
});

// ---------- Compartilhamento só-leitura ----------

test("compartilhar: pacote leva só o fluxo + subprocessos e o cadastro usado; não altera o cliente", () => {
  const c = criarClienteDeModelo("pcp");
  const a = adicionarModeloAoCliente(adicionarModeloAoCliente(c, "expedicao").cliente, "armazem").cliente;
  const antes = JSON.stringify(a);
  const alvo = ciclo(a);
  const p = criarPacote(a, alvo.id);
  assert.equal(JSON.stringify(a), antes, "cliente original mutado");
  const necessarios = fluxosNecessarios(a, alvo.id).map((f) => f.id);
  assert.deepEqual(p.cliente.fluxos.map((f) => f.id), necessarios);
  assert.ok(necessarios.length > 1 && necessarios.length < a.fluxos.length);
  assert.ok(!p.cliente.fluxos.some((f) => f.nome.includes("PCP")), "fluxo de outro processo vazou");
  const usados = new Set(p.cliente.fluxos.flatMap((f) => [...f.atual.nodes, ...(f.proposto?.nodes ?? [])]).map((n) => n.data.cargoId));
  for (const cg of p.cliente.cargos) assert.ok(usados.has(cg.id));
  assert.ok(!p.cliente.cargos.some((cg) => cg.id === "car-planejador-pcp"), "cargo do PCP vazou");
  // Pacote é cópia: alterar o pacote não altera o cliente.
  p.cliente.fluxos[0].nome = "alterado";
  assert.equal(JSON.stringify(a), antes);
});

test("compartilhar: ida e volta por link (deflate + base64url) e por arquivo .obp preservam os totais", async () => {
  const c = armazem();
  const f = ciclo(c);
  const p = criarPacote(c, f.id);
  const link = await linkCompartilhamento("https://exemplo.local", p);
  assert.match(link, /^https:\/\/exemplo\.local\/compartilhar#p=[A-Za-z0-9_-]+$/);
  const codigo = codigoDoHash(new URL(link).hash)!;
  const r = await decodificarPacote(codigo);
  assert.ok(r.ok);
  const total = (cli: Cliente, id: string) => resumoCenario(cli.fluxos.find((x) => x.id === id)!.atual, cli, undefined, "atual").totalMensal;
  assert.equal(Math.round(total(r.valor.cliente, f.id) * 100), Math.round(total(c, f.id) * 100));
  const comp = compararCenarios(r.valor.fluxo.atual, r.valor.fluxo.proposto!, r.valor.cliente);
  assert.ok(comp.resultadoLiquidoMensal > 0);
  const arq = lerPacoteTexto(JSON.stringify(p));
  assert.ok(arq.ok);
  assert.equal(arq.valor.fluxo.id, f.id);
  assert.match(nomeArquivoCompartilhamento(f), /\.obp$/);
});

test("compartilhar: rejeita conteúdo inválido, adulterado ou de outro tipo", async () => {
  const c = criarClienteDeModelo("pcp");
  const p = criarPacote(c, c.fluxos[0].id);
  assert.equal(lerPacote(null).ok, false);
  assert.equal(lerPacote({ ...p, tipo: "backup" }).ok, false);
  assert.equal(lerPacote({ ...p, app: "outro" }).ok, false);
  assert.equal(lerPacote({ ...p, fluxoId: "nao-existe" }).ok, false);
  assert.equal(lerPacote({ ...p, cliente: { ...p.cliente, cargos: "x" } }).ok, false);
  assert.equal(lerPacoteTexto("{não é json").ok, false);
  assert.equal((await decodificarPacote("@@@corrompido")).ok, false);
  assert.equal(codigoDoHash(""), null);
  assert.throws(() => criarPacote(c, "nao-existe"));
});

// ---------- Relatório executivo ----------

test("relatório: manchete, quadro Atual × Proposto em R$ e horas, oportunidades e FTE", () => {
  const c = criarClienteDeModelo("pcp");
  const f = c.fluxos[0];
  const r = resumoExecutivo(f, c);
  assert.equal(r.manchete.rotulo, "Economia líquida estimada");
  assert.ok(r.manchete.positivo);
  assert.equal(Math.round(r.manchete.valorMensal * 100) / 100, 4338.5);
  assert.equal(Math.round(r.manchete.valorAnual), Math.round(4338.5 * 12));
  const rotulos = r.linhas.map((l) => l.rotulo);
  for (const k of ["Pessoas (R$/mês)", "Mensalidades de sistemas (R$/mês)", "Total (R$/mês)", "Total (R$/ano)", "Horas de trabalho / mês"]) assert.ok(rotulos.includes(k), k);
  const total = r.linhas.find((l) => l.rotulo === "Total (R$/mês)")!;
  assert.equal(total.formato, "brl");
  assert.ok(total.atual > total.proposto!);
  assert.equal(r.linhas.find((l) => l.rotulo === "Horas de trabalho / mês")!.formato, "horas");
  assert.ok(r.oportunidades.length > 0 && r.oportunidades.length <= 5);
  assert.ok(r.sistemas.length > 0);
  assert.ok((r.horasLiberadasMes ?? 0) > 0);
  assert.equal(r.ftes, r.horasLiberadasMes! / HORAS_FTE_MES);
  assert.deepEqual(r.pendencias, []);
});

test("relatório: sem Proposto mostra custo atual; atividades incompletas viram pendências", () => {
  const c = criarClienteDeModelo("pcp");
  const f = { ...c.fluxos[0], proposto: null };
  f.atual = { ...f.atual, nodes: f.atual.nodes.map((n, i) => (i === 0 || n.type !== "etapa" ? n : { ...n, data: { ...n.data, tempoMinutos: 0 } })) };
  const r = resumoExecutivo(f, c);
  assert.equal(r.manchete.rotulo, "Custo atual do processo");
  assert.equal(r.comp, null);
  assert.ok(r.pendencias.length > 0);
});

// ---------- F1 pendente: subprocessos na tabela e na lente ----------

test("tabela: subprocessos aparecem com rollup, horas e gap Atual → Proposto", () => {
  const c = armazem();
  const f = ciclo(c);
  const subs = subprocessosTabela(f, "atual", c);
  const r = resumoCenario(f.atual, c, undefined, "atual");
  assert.equal(subs.length, r.subprocessos.filter((p) => p.noIds.length).length);
  assert.ok(subs.length >= 4);
  for (const s of subs) {
    assert.ok(f.atual.nodes.some((n) => n.id === s.id && n.type === "subprocesso"));
    assert.ok(s.mensal > 0 && s.horasMes > 0);
    assert.notEqual(s.gap, null);
  }
  assert.deepEqual(subprocessosTabela(criarClienteDeModelo("pcp").fluxos[0], "atual", criarClienteDeModelo("pcp")), []);
});

test("lente: cargo que só atua em subprocessos destaca o nó e entra no resumo", () => {
  const c = armazem();
  const f = ciclo(c);
  const diretos = new Set(f.atual.nodes.filter((n) => n.type === "etapa").map((n) => n.data.cargoId));
  const sub = f.atual.nodes.find((n) => n.type === "subprocesso")!;
  const alvo = c.cargos.find((cg) => !diretos.has(cg.id) && subprocessoTemCargo(sub.data.fluxoRefId, cg.id, c))
    ?? c.cargos.find((cg) => subprocessoTemCargo(sub.data.fluxoRefId, cg.id, c))!;
  assert.ok(alvo, "nenhum cargo no subprocesso");
  assert.equal(focoLente(sub, alvo.id, true), "destaque");
  assert.equal(focoLente(sub, alvo.id, false), "esmaecido");
  assert.equal(focoLente(sub, null, true), "normal");
  const r = resumoLente(f.atual, alvo.id, c);
  assert.ok(r.emSubprocessos > 0 && r.atividades >= r.emSubprocessos && r.mensal > 0);
  assert.equal(subprocessoTemCargo("nao-existe", alvo.id, c), false);
});
