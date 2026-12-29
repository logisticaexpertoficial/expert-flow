import { expect, test, type Locator, type Page } from "@playwright/test";
import { criarElemento } from "../src/lib/elementos";
import { criarCliente, criarFluxo } from "../src/lib/operacoes";
import { VERSAO_DADOS, type Cenario } from "../src/lib/tipos";

test.use({ viewport: { width: 1366, height: 768 } });

async function abrir(page: Page, tipoAresta?: "normal" | "retorno") {
  const cliente = criarCliente("Lote BPMN");
  const atual: Cenario = { nodes: [], edges: [] };
  atual.nodes = [
    { id: "a", label: "Receber", x: 0, y: 0 },
    { id: "b", label: "Conferir", x: 330, y: 0 },
    { id: "c", label: "Registrar", x: 330, y: 230 },
  ].map(({ id, label, x, y }) => {
    const no = criarElemento("etapa", { x, y }, atual);
    return { ...no, id, data: { ...no.data, label } };
  });
  if (tipoAresta) atual.edges.push({
    id: "lig-ab",
    source: "a",
    target: "b",
    sourceHandle: null,
    targetHandle: null,
    data: { rotulo: tipoAresta === "retorno" ? "Revisão" : "", tipo: tipoAresta },
  });
  cliente.fluxos.push({ ...criarFluxo("Conectar"), atual });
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
      };
    });
  }, { versao: VERSAO_DADOS, clientes: [cliente] });
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
  for (const id of ["a", "b", "c"]) await expect(no(page, id)).toBeInViewport();
}

const no = (page: Page, id: string) => page.getByTestId(`rf__node-${id}`);
const arestas = (page: Page) => page.locator(".react-flow__edge");
const ligar = (page: Page) => page.getByRole("button", { name: "Conectar", exact: true });

async function centro(alvo: Locator) {
  await expect(alvo).toBeVisible();
  const box = (await alvo.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function arrastar(page: Page, origem: Locator, destino: Locator) {
  const a = await centro(origem);
  const b = await centro(destino);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 14 });
  await page.mouse.up();
}

async function ajustarZoom(page: Page, zoom: number) {
  const viewport = page.locator(".react-flow__viewport");
  const lerZoom = () => viewport.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
  await expect.poll(lerZoom).toBeCloseTo(1, 3);
  if (zoom === 1) return;
  const ponto = await centro(page.locator(".react-flow"));
  await page.mouse.move(ponto.x, ponto.y);
  // Roda do React Flow 11: um passo em pixels multiplica o zoom por 2^(-deltaY * 0,002).
  await page.mouse.wheel(0, Math.round(Math.log2(1 / zoom) / 0.002));
  await expect.poll(lerZoom).toBeCloseTo(zoom, 2);
}

for (const zoom of [0.5, 0.82, 1]) {
  test(`conecta por cliques e por arraste no zoom ${zoom}`, async ({ page }) => {
    await abrir(page);
    await ajustarZoom(page, zoom);
    await expect(arestas(page)).toHaveCount(0);
    await page.keyboard.press("c");
    await expect(ligar(page)).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("dica-conectar")).toContainText("clique na origem");
    await no(page, "a").click();
    await expect(no(page, "a")).toHaveClass(/origem-conexao/);
    await expect(page.getByTestId("dica-conectar")).toContainText("clique no destino");
    await no(page, "b").click();
    await expect(arestas(page)).toHaveCount(1);
    await expect(arestas(page).first()).toHaveAttribute("aria-label", "Conexão de Atividade Receber para Atividade Conferir");
    await expect(page.locator(".origem-conexao")).toHaveCount(0);
    await expect(page.getByTestId("dica-conectar")).toContainText("clique na origem");
    await expect(page.getByRole("complementary", { name: "Painel lateral" })).toHaveCount(0);

    await ligar(page).click();
    await expect(ligar(page)).toHaveAttribute("aria-pressed", "false");
    await arrastar(
      page,
      no(page, "a").locator(".react-flow__handle.source.react-flow__handle-right"),
      no(page, "c").locator(".react-flow__handle.target.react-flow__handle-left"),
    );
    await expect(arestas(page)).toHaveCount(2);
    await expect(page.locator('.react-flow__edge[aria-label="Conexão de Atividade Receber para Atividade Registrar"]')).toHaveCount(1);
    await arrastar(
      page,
      no(page, "b").locator('.react-flow__handle.source[data-handleid="baixo-s"]'),
      no(page, "c").locator('.react-flow__handle.target[data-handleid="topo"]'),
    );
    await expect(arestas(page)).toHaveCount(3);
    await expect(page.locator('.react-flow__edge[aria-label="Conexão de Atividade Conferir para Atividade Registrar"]')).toHaveCount(1);
  });
}

test("Esc sai do modo e limpa a origem, e o duplo clique no modo não abre edição", async ({ page }) => {
  await abrir(page);
  await page.getByRole("combobox", { name: "Ver como cargo" }).focus();
  await page.keyboard.press("c");
  await expect(ligar(page)).toHaveAttribute("aria-pressed", "false");
  await ligar(page).click();
  await no(page, "a").dblclick();
  await expect(page.locator(".origem-conexao")).toHaveCount(0);
  await expect(page.getByTestId("edicao-rapida")).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: "Painel lateral" })).toHaveCount(0);
  await no(page, "a").click();
  await expect(no(page, "a")).toHaveClass(/origem-conexao/);
  await page.keyboard.press("Escape");
  await expect(ligar(page)).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId("dica-conectar")).toHaveCount(0);
  await expect(page.locator(".origem-conexao")).toHaveCount(0);
  await page.keyboard.press("c");
  await no(page, "b").click();
  await expect(no(page, "b")).toHaveClass(/origem-conexao/);
  await expect(arestas(page)).toHaveCount(0);
  await expect(page.locator(".react-flow__node")).toHaveCount(3);
});

test("reconecta a ponta de uma aresta existente e Ctrl+Z restaura a ligação", async ({ page }) => {
  await abrir(page, "retorno");
  const aresta = page.getByTestId("rf__edge-lig-ab");
  await expect(aresta).toHaveAttribute("aria-label", "Conexão de Atividade Receber para Atividade Conferir");
  await arrastar(
    page,
    aresta.locator(".react-flow__edgeupdater-target"),
    no(page, "c").locator(".react-flow__handle.target.react-flow__handle-left"),
  );
  await expect(arestas(page)).toHaveCount(1);
  await expect(aresta).toHaveAttribute("aria-label", "Conexão de Atividade Receber para Atividade Registrar");
  await expect(aresta.locator(".react-flow__edge-text")).toHaveText("Revisão");
  await expect(aresta.locator(".react-flow__edge-path")).toHaveAttribute("style", /stroke-dasharray/);
  await arrastar(
    page,
    aresta.locator(".react-flow__edgeupdater-target"),
    no(page, "a").locator(".react-flow__handle.target.react-flow__handle-left"),
  );
  await expect(aresta).toHaveAttribute("aria-label", "Conexão de Atividade Receber para Atividade Registrar");
  await page.keyboard.press("Control+z");
  await expect(arestas(page)).toHaveCount(1);
  await expect(aresta).toHaveAttribute("aria-label", "Conexão de Atividade Receber para Atividade Conferir");
});

const botaoDecisao = (page: Page) => page.getByRole("button", { name: "Decisão", exact: true });
const losango = (page: Page) => page.locator(".react-flow__node-decisao");
/** Nome falado de cada ponta; qualquer outro id é a Decisão criada no teste. */
const NOMES: Record<string, string> = { a: "Atividade Receber", b: "Atividade Conferir", c: "Atividade Registrar" };
const arestaEntre = (page: Page, origem: string, destino: string) =>
  arestas(page).and(page.getByLabel(`Conexão de ${NOMES[origem] ?? "Decisão"} para ${NOMES[destino] ?? "Decisão"}`, { exact: true }));

test("a Decisão da paleta entra entre a atividade selecionada e a seguinte e desfaz num passo", async ({ page }) => {
  await abrir(page, "normal");
  await no(page, "a").click();
  await botaoDecisao(page).click();
  await expect(losango(page)).toHaveCount(1);
  const id = (await losango(page).getAttribute("data-id"))!;
  await expect(arestaEntre(page, "a", id)).toHaveCount(1);
  await expect(arestaEntre(page, id, "b").locator(".react-flow__edge-text")).toHaveText("SIM");
  await expect(arestaEntre(page, "a", "b")).toHaveCount(0);
  await expect(page.getByTestId("rf__edge-lig-ab")).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(losango(page)).toHaveCount(0);
  await expect(arestaEntre(page, "a", "b")).toHaveCount(1);

});

test("soltar a Decisão no canvas encaixa a saída da atividade selecionada", async ({ page }) => {
  await abrir(page, "normal");
  await no(page, "a").click();
  await botaoDecisao(page).dragTo(page.getByTestId("area-desenho"), { targetPosition: { x: 450, y: 460 } });
  await expect(losango(page)).toHaveCount(1);
  const id = (await losango(page).getAttribute("data-id"))!;
  await expect(arestaEntre(page, "a", "b")).toHaveCount(0);
  await expect(arestaEntre(page, "a", id)).toHaveCount(1);
  await expect(arestaEntre(page, id, "b").locator(".react-flow__edge-text")).toHaveText("SIM");
});

test("o losango liga por arrasto com auto-pan e por dois cliques, com rótulos Sim e Não", async ({ page }) => {
  await abrir(page);
  await no(page, "a").click();
  await botaoDecisao(page).click();
  await expect(losango(page)).toHaveCount(1);
  const id = (await losango(page).getAttribute("data-id"))!;
  await expect(arestaEntre(page, "a", id)).toHaveCount(1);

  const direita = losango(page).locator(".react-flow__handle.source.react-flow__handle-right");
  const baixo = losango(page).locator('.react-flow__handle.source[data-handleid="baixo"]');
  const entrada = (destino: string) => no(page, destino).locator(".react-flow__handle.target.react-flow__handle-left");
  const label = (destino: string) => arestaEntre(page, id, destino).locator(".react-flow__edge-text");

  for (const handle of [direita, baixo]) {
    const p = await centro(handle);
    const captura = await handle.evaluate((el, { x, y }) =>
      [[-10.9, 0], [10.9, 0], [0, -10.9], [0, 10.9]].every(([dx, dy]) =>
        document.elementFromPoint(x + dx, y + dy) === el), p);
    expect(captura).toBe(true);
  }

  const viewport = page.locator(".react-flow__viewport");
  const lerX = () => viewport.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).e);
  const p = await centro(direita);
  const caixa = (await page.locator(".react-flow").boundingBox())!;
  await page.mouse.move(p.x + 10, p.y);
  await page.mouse.down();
  const xAntes = await lerX();
  await page.mouse.move(caixa.x + caixa.width - 4, p.y, { steps: 8 });
  await expect.poll(lerX).toBeLessThan(xAntes - 20);
  const b = await centro(entrada("b"));
  await page.mouse.move(b.x, b.y);
  await page.mouse.up();
  await expect(label("b")).toHaveText("SIM");
  await arrastar(page, baixo, entrada("c"));
  await expect(label("c")).toHaveText("NÃO");

  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await expect(arestas(page)).toHaveCount(1);
  await ligar(page).click();
  for (const destino of ["b", "c"]) {
    await losango(page).click();
    await no(page, destino).click();
  }
  await expect(label("b")).toHaveText("SIM");
  await expect(label("c")).toHaveText("NÃO");

  // Ao reabrir o Mapa no celular, o enquadramento inicial inclui o destino.
  await page.setViewportSize({ width: 400, height: 768 });
  await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await expect(no(page, "c")).toBeInViewport();
  await expect(no(page, "c").locator(".react-flow__handle.target")).toHaveCount(2);
});

test("ao excluir a saída Sim, a próxima ligação repõe Sim e mantém Não", async ({ page }) => {
  await abrir(page, "normal");
  await no(page, "a").click();
  await botaoDecisao(page).click();
  const id = (await losango(page).getAttribute("data-id"))!;
  const sim = arestaEntre(page, id, "b");
  const nao = arestaEntre(page, id, "c");
  const rotulo = (aresta: Locator) => aresta.locator(".react-flow__edge-text");

  await ligar(page).click();
  await losango(page).click();
  await no(page, "c").click();
  await expect(rotulo(nao)).toHaveText("NÃO");
  await ligar(page).click();

  await rotulo(sim).click();
  await page.getByRole("button", { name: "Excluir conexão" }).click();
  await expect(sim).toHaveCount(0);

  await ligar(page).click();
  await losango(page).click();
  await no(page, "b").click();
  await expect(rotulo(sim)).toHaveText("SIM");
  await expect(rotulo(nao)).toHaveText("NÃO");
});
