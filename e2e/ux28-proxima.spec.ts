import { expect, test } from "@playwright/test";

// UX-28 — "+" no card selecionado: próxima atividade já ligada, em um passo de desfazer.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("opsbp:dica-nav:v1", "1"); } catch {} });
});

test("o + aparece só no card selecionado; um clique cria atividade + ligação e Ctrl+Z desfaz os dois", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
  await expect(page.getByTestId("proxima-atividade")).toHaveCount(0);
  const nos = page.locator(".react-flow__node-etapa");
  const ligacoes = page.locator(".react-flow__edge");
  const n0 = await nos.count(), e0 = await ligacoes.count();
  await nos.first().click();
  await expect(page.getByTestId("proxima-atividade")).toHaveCount(1);
  await page.getByTestId("proxima-atividade").click();
  // A inserção no meio empurra o resto para a direita; o canvas só renderiza o que está visível: enquadra para contar tudo.
  await page.getByRole("button", { name: "Enquadrar fluxo" }).click();
  await expect(nos).toHaveCount(n0 + 1);
  await expect(ligacoes).toHaveCount(e0 + 1);
  await expect(page.locator(".react-flow__node-etapa.selected")).toHaveCount(1);
  // o botão acompanha o novo card selecionado
  await expect(page.getByTestId("proxima-atividade")).toHaveCount(1);
  await page.locator(".react-flow__pane").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("Control+z");
  await page.getByRole("button", { name: "Enquadrar fluxo" }).click();
  await expect(nos).toHaveCount(n0);
  await expect(ligacoes).toHaveCount(e0);
});
