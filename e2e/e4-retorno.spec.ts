import { expect, test } from "@playwright/test";

// Etapa 4 — retorno do investimento (payback), aditivo: não altera nenhum total.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("opsbp:dica-nav:v1", "1"); } catch {} });
});

test("informar o investimento mostra o retorno em meses, não muda os totais e persiste ao recarregar", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
  await page.getByRole("button", { name: "Atual × Proposto" }).click();
  await expect(page.getByTestId("comparativo-economia-total")).toContainText("R$ 8.980,00");
  await expect(page.getByTestId("comparativo-retorno")).toHaveCount(0); // sem dado, nada é inventado
  const campo = page.getByTestId("investimento-valor");
  await campo.fill("50000");
  await campo.blur();
  await expect(page.getByTestId("retorno-meses")).toHaveText("5,6 meses");
  await expect(page.getByTestId("comparativo-economia-total")).toContainText("R$ 8.980,00"); // total intacto
  // persiste
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.locator(".react-flow, [data-testid=investimento-valor]").first()).toBeVisible();
  if (!(await page.getByTestId("investimento-valor").isVisible().catch(() => false))) await page.getByRole("button", { name: "Atual × Proposto" }).click();
  await expect(page.getByTestId("investimento-valor")).toHaveValue("50.000");
  await expect(page.getByTestId("retorno-meses")).toHaveText("5,6 meses");
  // apagar o campo remove o bloco
  await page.getByTestId("investimento-valor").fill("");
  await page.getByTestId("investimento-valor").blur();
  await expect(page.getByTestId("comparativo-retorno")).toHaveCount(0);
});

test("excluir o Proposto também remove o campo de investimento", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
  await page.getByRole("button", { name: "Proposto", exact: true }).click();
  await page.getByTestId("excluir-proposto").click();
  await page.getByRole("dialog").getByRole("button", { name: /Excluir|Sim|Confirmar/ }).first().click();
  await expect(page.getByTestId("investimento-campo")).toHaveCount(0);
});
