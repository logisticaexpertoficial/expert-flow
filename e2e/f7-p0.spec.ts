import { expect, test, type Page } from "@playwright/test";
import { criarElemento } from "../src/lib/elementos";
import { criarCliente, criarFluxo } from "../src/lib/operacoes";
import { VERSAO_DADOS } from "../src/lib/tipos";

// Fase 7 — P0 da auditoria UX/UI (UX-01…UX-06).
test.use({ viewport: { width: 1366, height: 768 } });
async function abrirExemplo(page: Page) {
  await page.addInitScript(() => { try { localStorage.setItem("opsbp:dica-nav:v1", "1"); } catch {} });
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
}

test("UX-01: atividade nova não nasce sob a paleta, a legenda ou o minimapa", async ({ page }) => {
  await abrirExemplo(page);
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Atividade", exact: true }).click();
    await page.waitForTimeout(900); // 120 ms + 600 ms de reenquadramento + animação
    const cobertura = await page.evaluate(() => {
      const n = document.querySelector(".react-flow__node.selected")!.getBoundingClientRect();
      const ps = [...document.querySelectorAll(".react-flow__panel")].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
      return Math.max(...ps.map((p) => Math.max(0, Math.min(n.right, p.right) - Math.max(n.left, p.left)) * Math.max(0, Math.min(n.bottom, p.bottom) - Math.max(n.top, p.top)))) / (n.width * n.height);
    });
    expect(cobertura).toBeLessThan(0.02);
  }
});

test("UX-02: o selo do Proposto não cobre nenhum botão", async ({ page }) => {
  await abrirExemplo(page);
  await page.getByRole("button", { name: "Proposto", exact: true }).click();
  const selo = page.getByTestId("estado-proposto-badge");
  await expect(selo).toBeVisible();
  const cobre = await page.evaluate(() => {
    const b = document.querySelector("[data-testid=estado-proposto-badge]")!.getBoundingClientRect();
    return [...document.querySelectorAll("button")].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 0 && Math.max(0, Math.min(b.right, q.right) - Math.max(b.left, q.left)) * Math.max(0, Math.min(b.bottom, q.bottom) - Math.max(b.top, q.top)) > 4; }).length;
  });
  expect(cobre).toBe(0);
});

test("UX-03: ponto de conexão tem alvo de captura de pelo menos 22 px", async ({ page }) => {
  const cliente = criarCliente("Alvos de conexão");
  const fluxo = criarFluxo("Atividade e decisão");
  const etapa = { ...criarElemento("etapa", { x: 0, y: 0 }, fluxo.atual), id: "ux03-atividade" };
  const decisao = { ...criarElemento("decisao", { x: 360, y: 0 }, fluxo.atual), id: "ux03-decisao" };
  fluxo.atual.nodes.push(etapa, decisao);
  cliente.fluxos.push(fluxo);

  // Semeia antes de abrir o editor, que pode salvar o exemplo ao sair da página.
  await page.goto("/compartilhar");
  await page.evaluate(async (dados) => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:dica-nav:v1", "1");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: false, painel: false }));
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("ops-blueprint-br", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("workflow");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const tx = req.result.transaction("workflow", "readwrite");
        tx.objectStore("workflow").put(dados, "dados-v3");
        tx.oncomplete = () => { req.result.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      };
    });
  }, { versao: VERSAO_DADOS, clientes: [cliente] });
  await page.goto("/app");

  const card = page.getByTestId(`rf__node-${etapa.id}`);
  const noDecisao = page.getByTestId(`rf__node-${decisao.id}`);
  await expect(card).toBeInViewport();
  await expect(noDecisao).toBeInViewport();
  const viewport = page.locator(".react-flow__viewport");
  const lerZoom = () => viewport.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
  await expect.poll(lerZoom).toBeCloseTo(1, 3);

  for (const zoom of [1, 0.82, 0.5]) {
    if (zoom !== 1) {
      const area = (await page.locator(".react-flow").boundingBox())!;
      await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
      // No React Flow 11 a roda multiplica o zoom por 2^(-deltaY * 0,002).
      await page.mouse.wheel(0, Math.round(Math.log2((await lerZoom()) / zoom) / 0.002));
      await expect.poll(lerZoom).toBeCloseTo(zoom, 3);
    }
    await page.mouse.move(1, 1);
    const titulo = card.getByTestId(zoom === 1 ? "titulo-caixa" : "titulo-distante");
    await expect(titulo).toBeVisible();
    await expect(card).toBeInViewport();
    await expect(noDecisao).toBeInViewport();

    const lado = await card.locator(".react-flow__handle-left.target").evaluate((h) => {
      const b = h.getBoundingClientRect();
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      const acerta = (dx: number, dy: number) => h.contains(document.elementFromPoint(cx + dx, cy + dy));
      if (!acerta(0, 0)) return 0;
      let raio = 0;
      while (raio < 20) {
        const d = raio + 1;
        if (!(acerta(d, 0) && acerta(-d, 0) && acerta(0, d) && acerta(0, -d))) break;
        raio = d;
      }
      return raio * 2 + 1;
    });
    expect(lado, `lateral no zoom ${zoom}`).toBeGreaterThanOrEqual(22);

    for (const [no, id, topo, losango] of [[card, "topo", true, false], [card, "baixo-s", false, false], [noDecisao, "baixo", false, true]] as const) {
      const { altura, largura, invadeCard, acima, abaixo } = await no.locator(`[data-handleid="${id}"]`).evaluate((h, entrada) => {
        const b = h.getBoundingClientRect();
        const card = h.closest(".react-flow__node")!.getBoundingClientRect();
        const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
        const acerta = (x: number, y: number) => h.contains(document.elementFromPoint(x, y));
        let acima = 0, abaixo = 0, lateral = 0;
        while (acima < 80 && acerta(cx, cy - acima - 1)) acima++;
        while (abaixo < 80 && acerta(cx, cy + abaixo + 1)) abaixo++;
        while (lateral < 20 && acerta(cx - lateral - 1, cy) && acerta(cx + lateral + 1, cy)) lateral++;
        const centro = acerta(cx, cy);
        return {
          altura: centro ? acima + abaixo + 1 : 0,
          largura: centro ? lateral * 2 + 1 : 0,
          invadeCard: acerta(cx, entrada ? card.top + 1 : card.bottom - 1),
          acima,
          abaixo,
        };
      }, topo);
      expect(altura, `altura de ${id} no zoom ${zoom}`).toBeGreaterThanOrEqual(22);
      expect(largura, `largura de ${id} no zoom ${zoom}`).toBeGreaterThanOrEqual(22);
      if (losango) {
        // A saída do losango captura o ponteiro dos dois lados da ponta visível.
        expect(acima, `captura acima da ponta no zoom ${zoom}`).toBeGreaterThanOrEqual(10);
        expect(abaixo, `captura abaixo da ponta no zoom ${zoom}`).toBeGreaterThanOrEqual(10);
      } else {
        expect(invadeCard, `${id} invade o card no zoom ${zoom}`).toBe(false);
      }
    }

    for (const [alvo, nome] of [[titulo, "título"], [card.getByTestId("badge-custo"), "custo"]] as const) {
      const livre = await alvo.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      });
      expect(livre, `${nome} recebe o ponteiro no zoom ${zoom}`).toBe(true);
    }
  }
});

test("UX-04 e UX-06: cliente novo mostra 3 portas; 'Desenhar do zero' cria Início → Atividade → Fim ligados", async ({ page }) => {
  await abrirExemplo(page);
  await page.getByRole("button", { name: "Mostrar navegação" }).click().catch(() => {});
  await page.locator("aside button").filter({ hasText: "Clínica Exemplo" }).first().click();
  await page.getByText("Novo cliente", { exact: true }).click();
  await page.getByRole("dialog").locator("input").first().fill("Cliente P0");
  await page.keyboard.press("Enter");
  const portas = page.getByTestId("portas-primeiro-fluxo");
  await expect(portas.getByRole("button")).toHaveText(["Desenhar do zero", "Colar texto", "Usar um modelo"]);
  await page.getByTestId("porta-zero").click();
  await page.getByRole("dialog").locator("input").first().fill("Recebimento");
  await page.keyboard.press("Enter");
  await expect(page.locator(".react-flow__node")).toHaveCount(3);
  await expect(page.locator(".react-flow__edge")).toHaveCount(2);
  await expect(page.getByTestId("canvas-vazio")).toHaveCount(0);
});

test("UX-05: recarregar volta ao mesmo cliente, fluxo e cenário", async ({ page }) => {
  await abrirExemplo(page);
  await page.getByRole("button", { name: "Proposto", exact: true }).click();
  await expect(page.getByRole("button", { name: "Proposto", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(page.getByRole("button", { name: "Proposto", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("UX-05: sessão guardada de um cliente excluído cai no primeiro cliente, sem erro", async ({ page }) => {
  await abrirExemplo(page);
  await page.evaluate(() => localStorage.setItem("opsbp:sessao:v1", JSON.stringify({ clienteId: "nao-existe", fluxoId: "x", cenario: "proposto", visao: "tabela" })));
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.reload();
  await expect(page.locator(".react-flow")).toBeVisible();
  expect(erros).toEqual([]);
});
