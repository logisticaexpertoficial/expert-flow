import { expect, test, type Page } from "@playwright/test";

async function abrir(page: Page) {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  await page.goto("/app");
}

test("modo Assistida pelo sistema altera a atividade", async ({ page }) => {
  await abrir(page);
  await page.locator(".react-flow__node-etapa").first().click();
  const modo = page.getByRole("radio", { name: "Assistida pelo sistema", exact: true });
  await expect(modo).toBeVisible();
  await modo.click();
  await expect(modo).toBeChecked();
});

test.describe("celular", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("lista, entrega, comparação, edição e mapa sem rolagem lateral", async ({ page }) => {
    await abrir(page);
    const botao = (name: string) => page.getByRole("button", { name, exact: true });
    await expect(botao("Lista")).toHaveAttribute("aria-pressed", "true");
    await expect(botao("Comparar")).toBeInViewport();
    await expect(botao("Entregar ao cliente")).toBeInViewport();
    const lista = page.getByRole("region", { name: "Atividades do fluxo" });
    const primeira = lista.getByRole("button").first();
    await expect(primeira).toContainText("Receber guias");
    await expect(primeira).toContainText("R$");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await primeira.tap();
    const folha = page.getByRole("complementary", { name: "Painel lateral" });
    await expect(folha).toBeInViewport();
    await folha.getByRole("radio", { name: "Assistida pelo sistema" }).tap();
    await botao("Fechar painel").tap();
    await expect(primeira).toContainText("Assistida pelo sistema");
    await botao("Mapa").tap();
    await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
    await botao("Lista").tap();
    await expect(lista).toBeVisible();
  });
});

test("link real permite ampliar, reduzir, arrastar e ajustar", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", e => erros.push(e.message));
  await abrir(page);
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  const link = page.getByTestId("abrir-compartilhado");
  await expect(link).toHaveAttribute("href", /compartilhar#p=/);
  await page.goto((await link.getAttribute("href"))!);
  const visor = page.locator(".visor").first();
  const desenho = visor.getByRole("img").first();
  await expect(desenho).toBeVisible();
  const largura = async () => (await desenho.boundingBox())!.width;
  const inicial = await largura();
  const acao = (name: string) => page.getByRole("button", { name, exact: true }).first().click();
  await acao("+");
  expect(await largura()).toBeGreaterThan(inicial);
  await acao("-");
  expect(await largura()).toBeCloseTo(inicial);
  await acao("+");
  await visor.scrollIntoViewIfNeeded();
  await visor.hover();
  const x = (await desenho.boundingBox())!.x;
  await page.mouse.down();
  await page.mouse.move(100, 300);
  await page.mouse.up();
  expect((await desenho.boundingBox())!.x).not.toBe(x);
  await acao("Ajustar");
  expect(await largura()).toBeCloseTo(inicial);
  await expect(page.locator("output").filter({ hasText: "100%" }).first()).toBeVisible();
  expect(erros).toEqual([]);
});

test("capa sem rolagem interna e detalhes legíveis no A4", async ({ page }) => {
  await abrir(page);
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  const capa = page.getByTestId("capa");
  await expect(capa).toBeVisible();
  expect(await capa.evaluate(el => [el, ...el.querySelectorAll("*")].some(n =>
    /auto|scroll/.test(getComputedStyle(n).overflow) && (n.scrollWidth > n.clientWidth || n.scrollHeight > n.clientHeight)))).toBe(false);
  await page.emulateMedia({ media: "print" });
  const svg = page.getByTestId("detalhe-desenho").locator("figure > svg").first();
  await expect(svg).toBeVisible();
  expect(await svg.evaluate(el => {
    const { width, height } = (el as SVGSVGElement).viewBox.baseVal;
    const textos = [...el.querySelectorAll<SVGTextElement>('[data-forma="etapa"] text')];
    return width > 0 && height > 0 && textos.length > 0 && textos.every(t =>
      parseFloat(getComputedStyle(t).fontSize) * t.getScreenCTM()!.a * 0.75 >= 8);
  })).toBe(true);
});
