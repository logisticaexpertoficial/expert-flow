import { test } from "node:test";
import assert from "node:assert/strict";
import { gerarBackup, lerBackup } from "../src/lib/backup.ts";
import { duploCliqueAbreEdicao, duploCliqueNoPainel } from "../src/lib/duploClique.ts";
import { contarAtividades, tamanhoNo, tipoDoNo } from "../src/lib/elementos.ts";
import { alturaResumoDistante, fonteDistante, fonteQueCabe, LARGURA_CABECALHO_RAIA_DISTANTE, ZOOM_MINIMO } from "../src/lib/lod.ts";
import { criarClienteDeModelo, criarClienteEssenciais, MODELOS, MODELOS_ESSENCIAIS, type IdModelo } from "../src/lib/modelos.ts";
import { pedirArmazenamentoPersistente } from "../src/lib/storage.ts";
import type { Cenario } from "../src/lib/tipos.ts";

// v0.7.0 — nota 10: duplo toque, contagem de atividades, resumo de longe sem sobreposição nos modelos,
// referência técnica por frente, backup ida-e-volta com os campos v0.6 e armazenamento persistente.

test("v0.7.0: duplo toque (touch) não abre a edição rápida; mouse e caneta continuam abrindo", () => {
  assert.equal(duploCliqueAbreEdicao("touch"), false);
  assert.equal(duploCliqueAbreEdicao("mouse"), true);
  assert.equal(duploCliqueAbreEdicao("pen"), true);
  // Sem informação (teclado, eventos sintéticos): mantém o comportamento de sempre.
  assert.equal(duploCliqueAbreEdicao(null), true);
  assert.equal(duploCliqueAbreEdicao(undefined), true);
  // A mitigação "2º clique caiu no painel" continua igual para o mouse.
  assert.equal(duploCliqueNoPainel({ id: "a", t: 100 }, 300), "a");
});

test("v0.7.0: contarAtividades ignora início, fim, decisões, subprocessos e raias", () => {
  const recebimento = criarClienteDeModelo("recebimento").fluxos[0].atual;
  const atividades = recebimento.nodes.filter((n) => tipoDoNo(n) === "etapa").length;
  assert.equal(contarAtividades(recebimento), atividades);
  assert.equal(contarAtividades(recebimento), 7);
  assert.ok(recebimento.nodes.length > atividades, "o modelo tem também início/fim/decisão/raias");
  assert.equal(contarAtividades({ nodes: [] }), 0);
});

/** Pares (cima, baixo) de cards que dividem a mesma coluna do desenho. */
function paresNaMesmaColuna(c: Cenario) {
  const cards = c.nodes.filter((n) => tipoDoNo(n) === "etapa");
  const pares: [(typeof cards)[number], (typeof cards)[number]][] = [];
  for (const a of cards)
    for (const b of cards) {
      if (a === b || b.position.y <= a.position.y) continue;
      const la = tamanhoNo(a).largura;
      const lb = tamanhoNo(b).largura;
      if (a.position.x < b.position.x + lb && b.position.x < a.position.x + la) pares.push([a, b]);
    }
  return pares;
}

test("v0.7.0: nos modelos, o resumo de longe (fonte máxima) não cobre o card da raia de baixo", () => {
  const altura = alturaResumoDistante(fonteDistante(ZOOM_MINIMO));
  assert.ok(altura >= 200, `resumo de longe estimado em ${altura}px`);
  let comparados = 0;
  for (const m of MODELOS) {
    for (const f of m.criar().fluxos)
      for (const c of [f.atual, f.proposto].filter((x): x is Cenario => !!x))
        for (const [a, b] of paresNaMesmaColuna(c)) {
          comparados++;
          assert.ok(b.position.y - a.position.y >= altura, `${f.nome}: "${a.data.label}" cobre "${b.data.label}"`);
        }
  }
  assert.ok(comparados > 0, "há cards empilhados na mesma coluna para conferir");
});

test("v0.7.0: nos modelos, o cabeçalho da raia de longe cabe na calha esquerda (nenhum elemento começa nela)", () => {
  let conferidos = 0;
  for (const m of MODELOS) {
    for (const f of m.criar().fluxos)
      for (const c of [f.atual, f.proposto].filter((x): x is Cenario => !!x)) {
        const raias = c.nodes.filter((n) => tipoDoNo(n) === "raia");
        for (const n of c.nodes.filter((x) => tipoDoNo(x) !== "raia")) {
          const raia = raias.find((r) => n.position.y >= r.position.y && n.position.y < r.position.y + tamanhoNo(r).altura);
          if (!raia) continue;
          conferidos++;
          assert.ok(n.position.x - raia.position.x >= LARGURA_CABECALHO_RAIA_DISTANTE, `${f.nome}: "${n.data.label}" invade a calha de "${raia.data.label}"`);
        }
      }
  }
  assert.ok(conferidos > 50);
});

test("v0.7.0: cada frente dos Essenciais 80/20 cita a referência técnica de boas práticas de armazenagem ou inventário", () => {
  assert.equal(MODELOS_ESSENCIAIS.length, 5);
  for (const m of MODELOS_ESSENCIAIS) assert.match(m.referencia ?? "", /^Boas práticas de (?:armazenagem|inventário) — \S+/, m.id);
  // Os demais modelos não são obrigados a ter (não aparece selo vazio).
  const outros: IdModelo[] = ["armazem", "devolucoes", "pcp"];
  for (const id of outros) assert.ok(MODELOS.some((m) => m.id === id));
});

test("v0.7.0: backup ida-e-volta preserva envolvidos, recursos e tipos dos modelos v0.6", () => {
  const clientes = [criarClienteEssenciais(), criarClienteDeModelo("armazem"), criarClienteDeModelo("pcp")];
  const comEnvolvidos = clientes.flatMap((c) => c.fluxos).flatMap((f) => f.atual.nodes).filter((n) => n.data.envolvidosIds?.length);
  const comRecursos = clientes.flatMap((c) => c.fluxos).flatMap((f) => f.atual.nodes).filter((n) => n.data.recursoIds?.length);
  assert.ok(comEnvolvidos.length > 0 && comRecursos.length > 0, "o teste cobre os campos multi");
  const r = lerBackup(JSON.stringify(gerarBackup(clientes, "tudo")));
  assert.ok(r.ok, r.ok ? "" : r.erros.join("\n"));
  assert.deepEqual(r.valor, clientes);
});

test("v0.7.0: pede armazenamento persistente uma vez, sem quebrar quando a API falta ou falha", async () => {
  let pedidos = 0;
  assert.equal(await pedirArmazenamentoPersistente({ persisted: async () => false, persist: async () => (pedidos++, true) }), true);
  assert.equal(pedidos, 1);
  // Já persistente: não pede de novo.
  assert.equal(await pedirArmazenamentoPersistente({ persisted: async () => true, persist: async () => (pedidos++, true) }), true);
  assert.equal(pedidos, 1);
  assert.equal(await pedirArmazenamentoPersistente({ persist: async () => false }), false);
  assert.equal(await pedirArmazenamentoPersistente(undefined), null);
  assert.equal(await pedirArmazenamentoPersistente({ persist: async () => { throw new Error("negado"); } }), null);
});

test("v0.7.0: fonteQueCabe — a maior palavra (ou o texto inteiro) cabe na calha sem quebrar no meio", () => {
  // "Recebimento" (11 letras) em 152 px: 152 / (0,62 × 11) = 22 px.
  assert.equal(fonteQueCabe("Recebimento", 152, 32), 22);
  // Palavras curtas: vale o teto.
  assert.equal(fonteQueCabe("PCP", 152, 32), 32);
  assert.equal(fonteQueCabe("Compras e exceções", 152, 32), 30);
  // Texto inteiro numa linha (valor da raia).
  assert.equal(fonteQueCabe("R$ 13 mil/mês ⚠", 152, 32, true), 16);
  assert.equal(fonteQueCabe("", 152, 32), 32);
  for (const nome of ["Recebimento", "Qualidade", "Estoque", "Inventário", "Separação", "Expedição", "Produção"])
    assert.ok(0.62 * nome.length * fonteQueCabe(nome, LARGURA_CABECALHO_RAIA_DISTANTE - 12, 32) <= LARGURA_CABECALHO_RAIA_DISTANTE - 12, nome);
});
