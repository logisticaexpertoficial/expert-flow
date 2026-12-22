import { test } from "node:test";
import assert from "node:assert/strict";
import { criarPacote, decodificarPacote, codificarPacote, lerPacote, LIMITE_LINK_RECOMENDADO, linkCompartilhamento } from "../src/lib/compartilhar.ts";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { resumoCenario } from "../src/lib/custos.ts";
import { duploCliqueNoPainel, LIMITE_DUPLO_CLIQUE_MS } from "../src/lib/duploClique.ts";
import { graficoCapa, proporcao } from "../src/lib/graficoCapa.ts";
import { lerMarca, marcaPreenchida, MARCA_VAZIA } from "../src/lib/marca.ts";
import { criarClienteDeModelo } from "../src/lib/modelos.ts";
import { clienteDeModeloUsuario, criarModeloUsuario, lerModelosUsuario, resumoModeloUsuario, usarModeloNoCliente } from "../src/lib/modelosUsuario.ts";
import { criarCliente } from "../src/lib/operacoes.ts";
import { validarCliente } from "../src/lib/validacao.ts";

// F3: modelos do usuário, marca do consultor, gráfico da capa, link leve e duplo clique.

// Logo "real" (pouco compressível): bytes pseudoaleatórios determinísticos em base64.
const ALFA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
let semente = 7;
const LOGO = "data:image/png;base64," + Array.from({ length: 20_000 }, () => ALFA[(semente = (semente * 1103515245 + 12345) % 2147483648) % 64]).join("");
const armazem = () => criarClienteDeModelo("armazem");
const principal = (c: ReturnType<typeof armazem>) => c.fluxos[c.fluxos.length - 1];

// ---------- E: Salvar como modelo ----------

test("modelos do usuário: salvar leva o fluxo + subprocessos e só cargos/sistemas usados", () => {
  const c = armazem();
  const f = principal(c);
  const m = criarModeloUsuario(c, f.id, "  Meu ciclo  ");
  assert.equal(m.nome, "Meu ciclo");
  assert.equal(m.cliente.fluxos[0].id, f.id, "fluxo do modelo vem primeiro");
  assert.ok(m.cliente.fluxos.length > 1, "subprocessos incluídos");
  const r = resumoModeloUsuario(m);
  assert.equal(r.fluxos, m.cliente.fluxos.length);
  assert.ok(r.atividades > 0);
});

test("modelos do usuário: usar em outro cliente cria ids novos, remapeia subprocessos e mantém o total", () => {
  const c = armazem();
  const f = principal(c);
  const m = criarModeloUsuario(c, f.id, "Ciclo");
  const destino = criarCliente("Outro");
  const { cliente: d, fluxoId } = usarModeloNoCliente(destino, m);
  assert.ok(validarCliente(d).ok);
  const novo = d.fluxos.find((x) => x.id === fluxoId)!;
  assert.ok(!c.fluxos.some((x) => x.id === fluxoId), "id novo");
  for (const n of [...novo.atual.nodes, ...(novo.proposto?.nodes ?? [])])
    if (n.type === "subprocesso" && n.data.fluxoRefId) assert.ok(d.fluxos.some((x) => x.id === n.data.fluxoRefId), "ref remapeada");
  assert.ok(Math.abs(resumoCenario(novo.atual, d).totalMensal - resumoCenario(f.atual, c).totalMensal) < 0.01);
  // Usar duas vezes não duplica cargos/sistemas
  const dd = usarModeloNoCliente(d, m).cliente;
  assert.equal(dd.cargos.length, d.cargos.length);
  assert.equal(dd.fluxos.length, d.fluxos.length * 2);
  // Cliente novo
  const nc = clienteDeModeloUsuario(m);
  assert.ok(validarCliente(nc).ok);
  assert.equal(nc.nome, "Ciclo");
});

test("modelos do usuário: leitura do IndexedDB descarta itens corrompidos sem perder os bons", () => {
  const c = armazem();
  const bom = criarModeloUsuario(c, principal(c).id, "Bom");
  const lidos = lerModelosUsuario([bom, null, { id: "x" }, { ...bom, id: "y", fluxoId: "nao-existe" }, "lixo"]);
  assert.equal(lidos.length, 1);
  assert.equal(lidos[0].id, bom.id);
  assert.deepEqual(lerModelosUsuario(undefined), []);
});

// ---------- A: Marca do consultor ----------

test("marca: valida, corta textos, rejeita logo inválido; vazia não conta como preenchida", () => {
  const m = lerMarca({ nome: "  Ana  ", empresa: "x".repeat(300), contato: 5, logo: "javascript:alert(1)" });
  assert.equal(m.nome, "Ana");
  assert.equal(m.empresa.length, 120);
  assert.equal(m.contato, "");
  assert.equal(m.logo, null);
  assert.equal(marcaPreenchida(MARCA_VAZIA), false);
  assert.equal(marcaPreenchida(lerMarca(null)), false);
  assert.ok(marcaPreenchida(m));
});

test("marca: viaja no pacote compartilhado e é revalidada na leitura; pacote F2 sem marca continua válido", async () => {
  const c = armazem();
  const f = principal(c);
  const p = criarPacote(c, f.id, { consultor: { nome: "Ana", empresa: "Souza", contato: "ana@x.com", logo: "data:image/png;base64,AAAA" } });
  assert.equal(p.consultor?.empresa, "Souza");
  const r = await decodificarPacote(await codificarPacote(p));
  assert.ok(r.ok && r.valor.pacote.consultor?.nome === "Ana" && r.valor.pacote.consultor.logo === "data:image/png;base64,AAAA");
  const adulterado = lerPacote({ ...p, consultor: { nome: "<b>", logo: "data:text/html,x" } });
  assert.ok(adulterado.ok && adulterado.valor.pacote.consultor?.logo === null);
  const semMarca = criarPacote(c, f.id);
  assert.equal("consultor" in semMarca, false);
  assert.ok(lerPacote(semMarca).ok);
  assert.equal(criarPacote(c, f.id, { consultor: MARCA_VAZIA }).consultor, undefined);
});

// ---------- C: link leve ----------

test("link leve: sem logos (sistemas e consultor), mesmos fluxos e valores, e bem menor", async () => {
  const c = armazem();
  c.sistemas = c.sistemas.map((s) => ({ ...s, logo: LOGO }));
  const f = principal(c);
  const marca = { nome: "Ana", empresa: "Souza", contato: "", logo: LOGO };
  const cheio = await linkCompartilhamento("http://x", criarPacote(c, f.id, { consultor: marca }));
  const pLeve = criarPacote(c, f.id, { consultor: marca, leve: true });
  const leve = await linkCompartilhamento("http://x", pLeve);
  assert.ok(cheio.length > LIMITE_LINK_RECOMENDADO, `cheio ${cheio.length}`);
  assert.ok(leve.length <= LIMITE_LINK_RECOMENDADO && leve.length < cheio.length, `leve ${leve.length} vs ${cheio.length}`);
  assert.equal(pLeve.leve, true);
  assert.ok(pLeve.cliente.sistemas.every((s) => s.logo === null));
  assert.equal(pLeve.consultor?.logo, null);
  assert.equal(pLeve.consultor?.nome, "Ana");
  assert.ok(c.sistemas.every((s) => s.logo === LOGO), "cliente original intacto");
  const total = (x: typeof c, id: string) => resumoCenario(x.fluxos.find((y) => y.id === id)!.atual, x).totalMensal;
  assert.equal(total(pLeve.cliente, f.id), total(c, f.id));
});

// ---------- B: gráfico da capa ----------

test("gráfico da capa: barras = números do comparativo; sem Proposto não inventa", () => {
  const c = armazem();
  const f = principal(c);
  const comp = compararCenarios(f.atual, f.proposto!, c);
  const g = graficoCapa(comp.atual, comp.proposto);
  assert.equal(g.temProposto, true);
  const total = g.barras.find((b) => b.chave === "total")!;
  assert.equal(total.atual, comp.atual.totalMensal);
  assert.equal(total.proposto, comp.proposto.totalMensal);
  assert.ok(Math.abs(total.atual - total.proposto! - comp.resultadoLiquidoMensal) < 0.01);
  const pes = g.barras.find((b) => b.chave === "pessoas")!;
  assert.equal(pes.atual - pes.proposto!, comp.economiaPessoasMensal);
  assert.equal(g.maximo, Math.max(...g.barras.flatMap((b) => [b.atual, b.proposto ?? 0])));
  const s = graficoCapa(comp.atual, null);
  assert.equal(s.temProposto, false);
  assert.ok(s.barras.every((b) => b.proposto === null));
  assert.equal(proporcao(0, 100), 0);
  assert.equal(proporcao(100, 100), 1);
  assert.equal(proporcao(0.1, 100), 0.02, "piso visual");
  assert.equal(proporcao(5, 0), 0);
});

// ---------- D: duplo clique no painel recém-aberto ----------

test("duplo clique: 2º clique no painel dentro do limite abre a edição rápida; fora dele, não", () => {
  const u = { id: "n1", t: 1000 };
  assert.equal(duploCliqueNoPainel(u, 1000 + LIMITE_DUPLO_CLIQUE_MS - 1), "n1");
  assert.equal(duploCliqueNoPainel(u, 1000 + 120), "n1");
  assert.equal(duploCliqueNoPainel(u, 1000 + LIMITE_DUPLO_CLIQUE_MS), null);
  assert.equal(duploCliqueNoPainel(u, 1000 + 2000), null);
  assert.equal(duploCliqueNoPainel(null, 1000), null);
  assert.equal(duploCliqueNoPainel(u, 900), null, "relógio para trás não dispara");
});

// ---------- G: nada de R$ 0 silencioso ----------

test("lente: atividade do cargo com frequência faltando conta como incompleta (não some no total)", async () => {
  const { resumoLente } = await import("../src/lib/lente.ts");
  const c = armazem();
  const f = c.fluxos.find((x) => x.atual.nodes.some((n) => (n.type ?? "etapa") === "etapa" && n.data.cargoId))!;
  const alvo = f.atual.nodes.find((n) => (n.type ?? "etapa") === "etapa" && n.data.cargoId)!;
  const antes = resumoLente(f.atual, alvo.data.cargoId!, c);
  assert.equal(antes.incompletas, 0);
  const quebrado = { ...f.atual, nodes: f.atual.nodes.map((n) => (n.id === alvo.id ? { ...n, data: { ...n.data, frequenciaMensal: 0 } } : n)) };
  const depois = resumoLente(quebrado, alvo.data.cargoId!, c);
  assert.equal(depois.incompletas, 1);
  assert.equal(depois.atividades, antes.atividades);
});
