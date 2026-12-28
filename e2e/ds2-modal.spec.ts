import { expect, test, type Page } from "@playwright/test";

// Etapa 3, lote 2 — modais prendem o foco e devolvem ao botão que abriu.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("opsbp:dica-nav:v1", "1"); } catch {} });
});
async function abrir(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
}
const dentro = (page: Page, sel: string) => page.evaluate((s) => !!document.activeElement?.closest(s), sel);

test("Rascunho: o Tab nunca sai do modal, Shift+Tab também, e o foco volta ao botão ao fechar", async ({ page }) => {
  await abrir(page);
  const gatilho = page.getByRole("button", { name: "Rascunho a partir de texto" }).first();
  await gatilho.focus();
  await gatilho.press("Enter");
  const modal = page.locator('[aria-labelledby="titulo-rascunho"]');
  await expect(modal).toBeVisible();
  expect(await dentro(page, '[aria-labelledby="titulo-rascunho"]')).toBe(true);
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    expect(await dentro(page, '[aria-labelledby="titulo-rascunho"]')).toBe(true);
  }
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Shift+Tab");
    expect(await dentro(page, '[aria-labelledby="titulo-rascunho"]')).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  await expect(gatilho).toBeFocused();
});

test("Modelos: o Tab fica dentro do modal e o foco volta ao botão que abriu", async ({ page }) => {
  await abrir(page);
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  const gatilho = page.getByRole("button", { name: "Modelos por área" });
  await expect(gatilho).toBeVisible();
  await gatilho.focus();
  await gatilho.press("Enter");
  const modal = page.getByTestId("modelos-dialogo");
  await expect(modal).toBeVisible();
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    expect(await dentro(page, '[data-testid="modelos-dialogo"]')).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  await expect(gatilho).toBeFocused();
});
