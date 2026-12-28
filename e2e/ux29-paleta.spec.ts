import { expect, test } from "@playwright/test";

// UX-29 — Ctrl/Cmd + K: ir a uma atividade ou abrir uma tela, só por navegação.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("opsbp:dica-nav:v1", "1"); } catch {} });
});

test("Ctrl+K abre, filtra, Enter seleciona a atividade e Esc devolve o foco", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
  await page.locator(".react-flow__pane").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("Control+k");
  const paleta = page.getByTestId("paleta");
  await expect(paleta).toBeVisible();
  await expect(page.getByTestId("paleta-campo")).toBeFocused();
  const total = await page.getByTestId("paleta-item").count();
  expect(total).toBeGreaterThan(1);
  await page.getByTestId("paleta-campo").fill("zzzz");
  await expect(page.getByTestId("paleta-vazia")).toBeVisible();
  await page.getByTestId("paleta-campo").fill("");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("paleta-item").nth(1)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(paleta).toHaveCount(0);
  await expect(page.locator(".react-flow__node.selected")).toHaveCount(1);
  // Esc fecha e devolve o foco ao ponto de origem
  await page.locator(".react-flow__pane").focus().catch(() => {});
  const origem = page.getByRole("button", { name: "Mostrar navegação" });
  await origem.focus();
  await page.keyboard.press("Control+k");
  await expect(paleta).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(paleta).toHaveCount(0);
  await expect(origem).toBeFocused();
});

test("o evento de abertura (menu do celular) abre a paleta; comandos abrem a tabela e o comparativo sem mexer nos totais", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("opsbp:paleta")));
  await page.getByTestId("paleta-campo").fill("tabela");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("paleta")).toHaveCount(0);
  await expect(page.getByRole("table").first()).toBeVisible();
  // de dentro da tabela: Ctrl+K → comparativo
  await page.keyboard.press("Control+k");
  await page.getByTestId("paleta-campo").fill("Atual × Proposto");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("comparativo-economia-total")).toContainText("R$ 8.980,00");
  // da tela de comparativo, escolher uma atividade volta ao desenho com ela selecionada
  await page.keyboard.press("Control+k");
  await page.getByTestId("paleta-item").first().click();
  await expect(page.locator(".react-flow")).toBeVisible();
  await expect(page.locator(".react-flow__node.selected")).toHaveCount(1);
});

test("Ctrl+K não abre por cima de outro diálogo", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
  await page.getByRole("button", { name: "Mostrar navegação" }).focus();
  await page.evaluate(() => { const d = document.createElement("div"); d.setAttribute("role", "dialog"); d.id = "falso"; document.body.appendChild(d); });
  await page.keyboard.press("Control+k");
  await expect(page.getByTestId("paleta")).toHaveCount(0);
});
