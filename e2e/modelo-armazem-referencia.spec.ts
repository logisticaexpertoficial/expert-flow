import { expect, test, type Page } from "@playwright/test";

// Smoke do cliente-modelo de referência de armazém: carrega pela sidebar, confere que é adicional
// ao exemplo clínico e tira capturas (ficam em .smoke/, fora do git).

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  // F1: navegação e painel vêm recolhidos; este roteiro usa os dois abertos (preferência salva).
  await page.addInitScript(() => localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: true })));
});

async function foto(page: Page, nome: string) {
  await page.screenshot({ path: `.smoke/telas-modelo-armazem-referencia/${nome}.png`, fullPage: true });
}

async function abrirFluxo(page: Page, nome: string) {
  await page.getByRole("button", { name: nome, exact: true }).click();
  await expect(page.locator(".react-flow__node-raia").first()).toBeVisible();
  await page.getByRole("button", { name: "Enquadrar fluxo", exact: true }).click();
  await page.waitForTimeout(400);
}

test("modelo de referência de armazém: carregar pela sidebar e navegar nos fluxos", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));

  await page.goto("/app");
  await expect(page.getByText("Clínica Exemplo").first()).toBeVisible();
  await page.getByRole("button", { name: "Modelos por área" }).click();
  await page.getByRole("button", { name: "Criar em novo cliente: Armazém de referência — ciclo completo" }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Armazém de referência — ciclo completo" })).toBeVisible();
  // Adicional: o exemplo clínico continua lá (no seletor de clientes).
  await page.getByRole("button", { name: /trocar ou gerenciar clientes/ }).click();
  await expect(page.getByTestId("menu-clientes").getByText("Clínica Exemplo").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("8 cargos · 5 sistemas · 9 fluxos", { exact: true })).toBeVisible();

  await abrirFluxo(page, "1. Recebimento");
  await expect(page.locator(".react-flow__node").getByText("Divergência?", { exact: true })).toBeVisible();
  await foto(page, "1-recebimento-atual");
  await page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Proposto", exact: true }).click();
  await page.getByRole("button", { name: "Enquadrar fluxo", exact: true }).click();
  await page.waitForTimeout(400);
  await foto(page, "2-recebimento-proposto");
  await page.getByRole("button", { name: "Atual × Proposto", exact: true }).click();
  await foto(page, "3-recebimento-comparativo");

  await abrirFluxo(page, "4. Separação de pedidos");
  await page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Atual", exact: true }).click();
  await page.getByRole("button", { name: "Enquadrar fluxo", exact: true }).click();
  await page.waitForTimeout(400);
  await foto(page, "4-separacao-atual");

  await abrirFluxo(page, "7. Inventário cíclico");
  await page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Atual", exact: true }).click();
  await page.getByRole("button", { name: "Enquadrar fluxo", exact: true }).click();
  await page.waitForTimeout(400);
  await foto(page, "5-inventario-ciclico-atual");

  await abrirFluxo(page, "8. Devoluções (logística reversa)");
  await foto(page, "6-devolucoes");

  await abrirFluxo(page, "9. Ciclo do pedido no armazém");
  await foto(page, "7-ciclo-do-pedido");

  await page.getByRole("button", { name: "Gente", exact: true }).click();
  await foto(page, "8-times");
  await page.getByRole("button", { name: "Sistemas", exact: true }).click();
  await foto(page, "9-sistemas");

  expect(erros).toEqual([]);
});
