import { expect, test, type Locator, type Page } from "@playwright/test";

async function tamanho(no: Locator) {
  return no.evaluate((el) => ({ largura: (el as HTMLElement).offsetWidth, altura: (el as HTMLElement).offsetHeight }));
}

async function redimensionar(page: Page, no: Locator) {
  const antes = await tamanho(no);
  const alca = no.locator(".react-flow__resize-control.bottom.right.handle");
  await expect(alca).toBeVisible();
  const r = (await alca.boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width / 2 + 65, r.y + r.height / 2 + 55, { steps: 12 });
  await page.mouse.up();
  await expect.poll(async () => (await tamanho(no)).largura).toBeGreaterThan(antes.largura + 20);
  await expect.poll(async () => (await tamanho(no)).altura).toBeGreaterThan(antes.altura + 20);
  return tamanho(no);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
});

test("fase desenhada permite resize e persiste", async ({ page }) => {
  await page.goto("/app");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  const existentes = await page.locator(".react-flow__node-raia").evaluateAll((nos) => nos.map((n) => n.getAttribute("data-id")));
  await page.getByRole("button", { name: "Desenhar fase", exact: true }).click();
  const camada = page.getByTestId("camada-desenhar-raia");
  await expect(camada).toBeVisible();
  const r = (await camada.boundingBox())!;
  await page.mouse.move(r.x + 190, r.y + 200);
  await page.mouse.down();
  await page.mouse.move(r.x + 510, r.y + 400, { steps: 10 });
  await expect(page.getByTestId("fantasma-raia")).toBeVisible();
  await page.mouse.up();
  await expect(camada).toHaveCount(0);
  const nova = page.locator(".react-flow__node-raia");
  const id = await nova.evaluateAll((nos, ids) => nos.find((n) => !ids.includes(n.getAttribute("data-id")))!.getAttribute("data-id"), existentes);
  const no = page.locator(`.react-flow__node-raia[data-id="${id}"]`);
  const final = await redimensionar(page, no);
  // O autosave deve sobreviver à remontagem e ao reenquadramento do canvas.
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(no).toBeVisible();
  await expect.poll(() => tamanho(no)).toEqual(final);

});


test("fase justa aos cards volta a ser selecionada pela borda e redimensionada", async ({ page }) => {
  await page.goto("/app");
  const cards = page.locator(".react-flow__node-etapa");
  await expect(cards.nth(1)).toBeVisible();
  const card1 = (await cards.nth(0).boundingBox())!;
  const card2 = (await cards.nth(1).boundingBox())!;
  const posicoes = await cards.evaluateAll((nos) => nos.map((n) => (n as HTMLElement).style.transform));
  const existentes = await page.locator(".react-flow__node-raia").evaluateAll((nos) => nos.map((n) => n.getAttribute("data-id")));
  await page.getByRole("button", { name: "Desenhar fase", exact: true }).click();
  await expect(page.getByTestId("camada-desenhar-raia")).toBeVisible();
  await page.mouse.move(card1.x - 6, card1.y - 6);
  await page.mouse.down();
  await page.mouse.move(card2.x + card2.width + 6, card2.y + card2.height + 6, { steps: 10 });
  await page.mouse.up();
  await expect(page.getByTestId("camada-desenhar-raia")).toHaveCount(0);
  const id = await page.locator(".react-flow__node-raia").evaluateAll((nos, ids) => nos.find((n) => !ids.includes(n.getAttribute("data-id")))!.getAttribute("data-id"), existentes);
  const no = page.locator(`.react-flow__node-raia[data-id="${id}"]`);
  await expect(no).toHaveClass(/selected/);
  const moldura = (await no.boundingBox())!;
  // Fora da moldura, mas dentro do canvas: remove a seleção inicial do desenho.
  await page.mouse.click(moldura.x + moldura.width / 2, moldura.y - 20);
  await expect(no).not.toHaveClass(/selected/);
  await expect(no.locator(".react-flow__resize-control.handle")).toHaveCount(0);
  await no.getByTestId("borda-selecao-raia-bottom").click();
  await expect(no).toHaveClass(/selected/);
  await redimensionar(page, no);
  // Resize altera só a moldura, sem deslocar os quadros.
  await expect.poll(() => cards.evaluateAll((nos) => nos.map((n) => (n as HTMLElement).style.transform))).toEqual(posicoes);
});
