import { expect, test } from "@playwright/test";

// Fase 10 — UX-10/11/12/14/20 (itens estruturais aprovados).
test.use({ viewport: { width: 1366, height: 768 } });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("opsbp:dica-nav:v1", "1"); } catch {} });
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
});

test("UX-10/20: barra de status única; pendências viram indicador com lista que leva ao elemento", async ({ page }) => {
  const barra = page.getByTestId("barra-status");
  await expect(barra).toBeVisible();
  await expect(barra).toContainText("Atual");
  await expect(page.getByTestId("sem-problemas")).toBeVisible();
  // Duplicar só um card cria uma atividade sem conectores.
  await page.locator(".react-flow__node-etapa").first().click();
  await page.keyboard.press("Control+d");
  const checar = page.getByTestId("checar-fluxo");
  await expect(checar).toBeVisible();
  const caixaBarra = (await barra.boundingBox())!;
  const caixaChecar = (await checar.boundingBox())!;
  expect(caixaChecar.y).toBeGreaterThanOrEqual(caixaBarra.y - 1);
  await checar.locator("summary").click();
  await expect(checar.getByRole("button", { name: /não está ligada a nada/ }).first()).toBeVisible();
  await page.getByRole("button", { name: "Proposto", exact: true }).click();
  await expect(barra.getByTestId("estado-proposto-badge")).toBeVisible();
});

test("UX-11: paleta mostra os nomes a partir de 1280 px e recolhe para só ícones (lembrado)", async ({ page }) => {
  const paleta = page.getByRole("navigation", { name: "Elementos do fluxograma" });
  await expect(paleta).toContainText("Atividade");
  await expect(paleta).toContainText("Decisão");
  await page.getByTestId("paleta-alternar-nomes").click();
  await expect(paleta).not.toContainText("Decisão");
  await page.reload();
  await expect(page.locator(".react-flow")).toBeVisible();
  await expect(paleta).not.toContainText("Decisão");
  await expect(page.getByRole("button", { name: "Decisão", exact: true })).toBeVisible();
});

test("UX-12: no Proposto o resultado aparece em destaque, com o valor anual no detalhe", async ({ page }) => {
  await page.getByRole("button", { name: "Proposto", exact: true }).click();
  const heroi = page.getByTestId("consolidado-heroi");
  await expect(heroi).toBeVisible();
  await expect(heroi).toContainText("↓");
  const tamanho = await heroi.evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  expect(tamanho).toBeGreaterThanOrEqual(16);
});

test("UX-14: Visão do cliente responde atual, proposto, economia e oportunidades (sem somar)", async ({ page }) => {
  await page.getByTitle("Visão do cliente").first().click();
  const bloco = page.getByTestId("visao-quatro-respostas");
  await expect(bloco).toBeVisible();
  await expect(page.getByTestId("vc-atual")).toBeVisible();
  await expect(page.getByTestId("vc-proposto")).toBeVisible();
  await expect(page.getByTestId("vc-economia")).toHaveAttribute("data-sinal", "economia");
  await expect(page.getByTestId("vc-oportunidades")).toContainText("pessoas e uso de sistemas");
  await expect(bloco.getByTestId("decomposicao-economia")).toContainText("Economia líquida");
});
