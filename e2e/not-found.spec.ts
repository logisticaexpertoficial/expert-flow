import { expect, test } from "@playwright/test";

test("rota inexistente devolve 404 em português, com saída para a página inicial e a ferramenta", async ({ page }) => {
  const resposta = await page.goto("/rota-que-nao-existe");
  expect(resposta?.status()).toBe(404);
  await expect(page).toHaveTitle("Página não encontrada — Expert Flow");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(page.getByRole("heading", { level: 1, name: "Página não encontrada" })).toBeVisible();
  await expect(page.getByText("This page could not be found")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Abrir ferramenta" })).toHaveAttribute("href", "/app");
  const inicio = page.getByRole("link", { name: "Ir para a página inicial" });
  await expect(inicio).toHaveAttribute("href", "/");
  await inicio.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Atual × Proposto");
});
