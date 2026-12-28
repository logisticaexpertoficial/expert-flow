import { expect, test } from "@playwright/test";

// UX-30 (enxuto) — Criar proposto mostra o custo do Atual e deixa aplicar sugestões já na criação.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("opsbp:dica-nav:v1", "1"); } catch {} });
});

async function abrirSemProposto(page: import("@playwright/test").Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
  // exclui o Proposto do exemplo para voltar ao estado "sem proposto"
  await page.getByRole("button", { name: "Proposto", exact: true }).click();
  await page.getByTestId("excluir-proposto").click();
  await page.getByRole("dialog").getByRole("button", { name: /Excluir|Sim|Confirmar/ }).first().click();
  await expect(page.getByRole("button", { name: "Criar proposto", exact: true })).toBeVisible();
}

test("diálogo mostra o custo do Atual; Cancelar não grava nada; Esc também fecha", async ({ page }) => {
  await abrirSemProposto(page);
  await page.getByRole("button", { name: "Criar proposto", exact: true }).first().click();
  const dlg = page.getByTestId("criar-proposto-dialogo");
  await expect(dlg).toBeVisible();
  await expect(page.getByTestId("criar-proposto-topo").locator("li").first()).toBeVisible();
  await dlg.getByRole("button", { name: "Cancelar" }).click();
  await expect(dlg).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Atual × Proposto", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Criar proposto", exact: true }).first().click();
  await page.keyboard.press("Escape");
  await expect(dlg).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Atual × Proposto", exact: true })).toHaveCount(0);
});

test("criar sem marcar nada = cópia do Atual, com economia R$ 0", async ({ page }) => {
  await abrirSemProposto(page);
  await page.getByRole("button", { name: "Criar proposto", exact: true }).first().click();
  await page.getByTestId("criar-proposto-confirmar").click();
  await page.getByRole("button", { name: "Atual × Proposto", exact: true }).click();
  await expect(page.getByTestId("comparativo-economia-total")).toContainText("R$ 0,00");
});

test("marcar uma sugestão mostra a estimativa e o Proposto nasce com exatamente essa economia", async ({ page }) => {
  await abrirSemProposto(page);
  await page.getByRole("button", { name: "Criar proposto", exact: true }).first().click();
  await expect(page.getByTestId("criar-proposto-economia")).toHaveCount(0);
  await page.getByTestId("criar-proposto-sugestao").first().check();
  const estimativa = await page.getByTestId("criar-proposto-economia").textContent();
  const valor = estimativa!.match(/R\$\s?[\d.]+,\d{2}/)![0];
  await page.getByTestId("criar-proposto-confirmar").click();
  await page.getByRole("button", { name: "Atual × Proposto", exact: true }).click();
  await expect(page.getByTestId("comparativo-economia-total")).toContainText(valor.replace(/\s/g, " "));
});
