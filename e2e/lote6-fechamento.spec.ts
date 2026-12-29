import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { criarElemento } from "../src/lib/elementos";
import { criarCliente, criarFluxo } from "../src/lib/operacoes";
import { VERSAO_DADOS, type Cliente } from "../src/lib/tipos";

function exemplo(quantidade = 2, custo: number | null = 60) {
  const cliente = criarCliente("Depósito");
  const fluxo = criarFluxo("Pedidos");
  cliente.fluxos.push(fluxo);
  for (let i = 0; i < quantidade; i++) {
    const no = criarElemento("etapa", { x: (i % 3) * 320, y: Math.floor(i / 3) * 550 }, fluxo.atual);
    Object.assign(no.data, {
      label: i ? `Conferir volume ${i}` : "Digitar pedido",
      tempoMinutos: 10, frequenciaMensal: 300, custoHoraManual: custo,
    });
    fluxo.atual.nodes.push(no);
  }
  const [a, b] = fluxo.atual.nodes;
  fluxo.atual.edges.push({ id: "ligacao", source: a.id, target: b.id });
  fluxo.proposto = structuredClone(fluxo.atual);
  fluxo.proposto.nodes[1].data.tempoMinutos = 5;
  return { cliente, fluxo };
}

async function abrir(page: Page, cliente: Cliente, caminho = "/app") {
  await page.goto("/compartilhar");
  await page.evaluate(async dados => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:dica-nav:v1", "1");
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
  await page.goto(caminho);
  if (caminho === "/app" && (page.viewportSize()?.width ?? 0) <= 640) await page.getByRole("button", { name: "Mapa", exact: true }).click();
  if (caminho === "/app") await expect(page.locator(".react-flow__node").first()).toBeVisible();
}

test("rascunho mantém contraste e Enter permite editar o rótulo da ligação", async ({ page }) => {
  await abrir(page, exemplo().cliente);
  await page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Proposto", exact: true }).click();
  await expect(page.getByTestId("estado-proposto-badge")).toHaveValue("rascunho");
  const selo = page.getByTestId("barra-status").getByText(/Proposto em rascunho/);
  await expect(selo).toBeVisible();
  await expect(selo).toHaveCSS("color", "rgb(120, 53, 15)");
  await expect(selo).toHaveCSS("background-color", "rgb(255, 251, 235)");
  const nos = page.locator(".react-flow__node");
  await expect(nos).toHaveCount(2);
  for (const no of await nos.all()) await expect(no).toHaveCSS("opacity", "1");
  const ligacao = page.locator(".react-flow__edge");
  await ligacao.focus();
  await page.keyboard.press("Enter");
  const campo = page.getByLabel("Rótulo do conector");
  await expect(campo).toBeFocused();
  await page.keyboard.type("Aprovado");
  await expect(ligacao).toContainText("Aprovado");
});

test("desfazer protege o ajuste manual até a confirmação", async ({ page }) => {
  await abrir(page, exemplo().cliente);
  const item = page.getByTestId("sugestoes-automacao").locator("li[data-sugestao]").filter({ hasText: "Digitar pedido" });
  const abrirSugestoes = async () => {
    await page.getByRole("button", { name: "Mostrar painel do fluxo" }).click();
    await page.getByText("Análise e sugestões", { exact: true }).click();
  };
  await abrirSugestoes();
  await item.getByRole("button", { name: /^Aplicar sugestão/ }).click();
  const ver = item.getByRole("button", { name: "Ver", exact: true });
  await ver.click();
  const tempo = page.getByLabel(/^Tempo( de pessoa)? \(min\)/);
  await tempo.fill("17");
  await tempo.press("Tab");
  const fechar = page.getByRole("button", { name: "Fechar painel", exact: true });
  const desfazer = item.getByRole("button", { name: /^Desfazer sugestão/ });
  await fechar.click();
  await abrirSugestoes();
  await desfazer.click();
  await expect(item.getByRole("alert")).toContainText("descartar esses ajustes manuais");
  await item.getByText("Cancelar").click();
  await ver.click();
  await expect(tempo).toHaveValue("17");
  await fechar.click();
  await abrirSugestoes();
  await desfazer.click();
  await item.getByText("Restaurar anterior").click();
  await expect(item).toHaveAttribute("data-estado", "disponivel");
  await fechar.click();
  await page.locator(".react-flow__node").filter({ hasText: "Digitar pedido" }).click();
  await expect(tempo).toHaveValue("10");
});

for (const width of [1440, 390]) {
  test(`paleta alcança o último de 90 nós e preserva o nome após reduzir o zoom em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const { cliente, fluxo } = exemplo(90);
    await abrir(page, cliente);
    const alvo = page.locator(`.react-flow__node[data-id="${fluxo.atual.nodes[89].id}"]`);
    await expect(alvo).not.toBeInViewport();
    await page.keyboard.press("Control+k");
    await page.getByTestId("paleta-campo").fill("Conferir volume 89");
    await page.keyboard.press("Enter");
    await expect(alvo).toHaveClass(/selected/);
    await expect(alvo).toBeInViewport({ ratio: 0.95 });
    const nome = page.getByLabel("Nome do elemento");
    await expect(nome).toHaveValue("Conferir volume 89");
    await expect.poll(() => alvo.evaluate(el => {
      const r = el.getBoundingClientRect();
      return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest(".react-flow__node") === el;
    })).toBe(true);
    await nome.fill("Conferência final");
    await nome.press("Tab");
    const zoom = () => page.locator(".react-flow__viewport").evaluate(el => new DOMMatrix(getComputedStyle(el).transform).a);
    const antes = await zoom();
    await alvo.hover();
    await page.mouse.wheel(0, 120);
    await expect.poll(zoom).toBeLessThan(antes);
    await expect(alvo).toContainText("Conferência final");
    await expect(nome).toHaveValue("Conferência final");
    await expect(page.locator('[role="status"][title^="Salvo neste navegador"]')).toHaveCount(1);
    await page.reload();
    if (width <= 640) {
      const mapa = page.getByRole("button", { name: "Mapa", exact: true });
      await expect(mapa.or(page.locator(".react-flow__node").first()).first()).toBeVisible();
      if (await mapa.isVisible()) await mapa.click();
    }
    await expect(page.locator(".react-flow__node").first()).toBeVisible();
    await page.keyboard.press("Control+k");
    await page.getByTestId("paleta-campo").fill("Conferência final");
    await page.keyboard.press("Enter");
    await expect(nome).toHaveValue("Conferência final");
  });
}

for (const custo of [null, 60]) {
  test(`Visão do cliente ${custo ? "com" : "sem"} custos`, async ({ page }) => {
    await abrir(page, exemplo(2, custo).cliente);
    await page.getByTitle("Visão do cliente").first().click();
    const resumo = page.getByTestId("visao-quatro-respostas");
    await expect(resumo).toBeVisible();
    const grafico = page.getByRole("img", { name: /^Composição do custo/ });
    if (!custo) {
      await expect(grafico).toHaveCount(0);
      return;
    }
    await expect(page.getByTestId("vc-oportunidades")).toBeVisible();
    await expect(grafico).toBeVisible();
    const caixa = (await resumo.boundingBox())!;
    expect((await grafico.boundingBox())!.y).toBeGreaterThanOrEqual(caixa.y + caixa.height);
  });
}

test("pacote sem valores exclui custo legado e relatório operacional oculta gráficos financeiros", async ({ page }) => {
  const { cliente, fluxo } = exemplo();
  Object.assign(fluxo.atual.nodes[0].data, { custoHora: 987654 });
  await abrir(page, cliente);
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  const dialogo = page.getByRole("dialog", { name: "Entregar ao cliente" });
  await expect(dialogo.getByTestId("modo-sem-custos")).toBeChecked();
  const download = page.waitForEvent("download");
  await dialogo.getByRole("button", { name: "Baixar .obp" }).click();
  const texto = await readFile(await (await download).path(), "utf8");
  const pacote = JSON.parse(texto);
  expect(pacote.semCustos).toBe(true);
  expect(pacote.cliente.fluxos[0].atual.nodes[0].data).not.toHaveProperty("custoHora");
  expect(texto).not.toMatch(/:\s*987654\b/);
  await page.goto("/relatorio?cliente=" + cliente.id + "&fluxo=" + fluxo.id);
  await expect(page.getByRole("table", { name: "Sistemas usados no fluxo" }).first()).toBeVisible();
  await expect(page.getByRole("table", { name: "Custo por cargo" })).toHaveCount(0);
  await expect(page.locator("article figure[role=img]").first()).toBeVisible();
  await page.getByTestId("modelo-operacional").click();
  await expect(page.locator("article figure[role=img]")).toHaveCount(0);
  await expect(page.locator("article")).not.toContainText(/R\$\s*\d/);
});

test("relatório sinaliza atividade incompleta no subprocesso", async ({ page }) => {
  const { cliente, fluxo } = exemplo(2, null);
  const pai = criarFluxo("Expedição");
  const sub = criarElemento("subprocesso", { x: 0, y: 0 }, pai.atual);
  sub.data.fluxoRefId = fluxo.id;
  pai.atual.nodes.push(sub);
  cliente.fluxos.unshift(pai);
  await abrir(page, cliente, "/relatorio?cliente=" + cliente.id + "&fluxo=" + pai.id);
  await expect(page.locator("article")).toContainText("2 atividades com custo incompleto");
  await expect(page.getByTestId("relatorio-completo")).toHaveCount(0);
});

test.describe("sem service worker", () => {
  // O cache offline entregaria o arquivo que este teste faz falhar.
  test.use({ serviceWorkers: "block" });

  test("falha ao carregar a Visão do cliente oferece resgate dos dados", async ({ page }) => {
    const { cliente } = exemplo();
    await abrir(page, cliente);
    await page.route("**/_next/static/chunks/*.js", rota => rota.abort());
    await page.getByTitle("Visão do cliente").first().click();
    await expect(page.getByRole("heading", { name: "Não foi possível exibir esta página" })).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Exportar dados brutos" }).click();
    const bruto = JSON.parse(await readFile(await (await download).path(), "utf8"));
    expect(bruto.banco.clientes[0].id).toBe(cliente.id);
  });
});
