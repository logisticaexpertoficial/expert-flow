import { expect, test, type Page } from "@playwright/test";

// v0.5.3 — navegação canvas-first: o fluxo é sempre a tela principal; Times/Sistemas abrem num
// painel lateral sobre o canvas (Esc, X ou clique fora fecham); clientes num seletor compacto.
// Capturas em .smoke/nav/ (fora do git).

const DIR = ".smoke/nav";
const foto = (page: Page, nome: string) => page.screenshot({ path: `${DIR}/${nome}.png` });
const painel = (page: Page) => page.getByTestId("painel-cadastro");
const seletor = (page: Page) => page.getByRole("button", { name: /trocar ou gerenciar clientes/ });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
});

function vigiarErros(page: Page) {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  return erros;
}

async function abrir(page: Page) {
  await page.goto("/app");
  if ((page.viewportSize()?.width ?? 0) <= 640) await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(300);
}

async function areaCanvas(page: Page) {
  return page.evaluate(() => {
    const r = document.querySelector(".react-flow")!.getBoundingClientRect();
    return (r.width * r.height) / (innerWidth * innerHeight);
  });
}

test("canvas-first no desktop: painel de cadastros sobre o canvas, Esc/X/clique fora, seletor de clientes", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);

  // (a) Navegação recolhida: canvas ≥ 90% da área.
  expect(await areaCanvas(page)).toBeGreaterThanOrEqual(0.9);
  await foto(page, "a-canvas-nav-recolhida");

  // Navegação única: seletor de cliente, seções e fluxos na mesma coluna.
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  const nav = page.getByRole("complementary", { name: "Navegação" });
  await expect(nav.getByTestId("setup-cliente")).toBeVisible();
  await expect(nav.getByRole("navigation", { name: "Seções do cliente" })).toBeVisible();
  await expect(nav.getByTitle("Novo fluxo")).toBeVisible();
  expect((await nav.boundingBox())!.width).toBeLessThanOrEqual(240);

  // (b) Gente abre como painel; o canvas continua montado e visível ao lado.
  const times = nav.getByRole("button", { name: "Gente", exact: true });
  await times.click();
  await expect(painel(page)).toBeVisible();
  await expect(times).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("tab", { name: "Gente" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: "Gente" })).toBeFocused();
  await expect(painel(page)).toContainText("›");
  const caixa = (await painel(page).boundingBox())!;
  expect(caixa.width).toBeGreaterThanOrEqual(400);
  expect(caixa.width).toBeLessThanOrEqual(480);
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.waitForTimeout(250);
  await foto(page, "b-times-sobre-canvas");

  // Esc fecha e devolve o foco a quem abriu.
  await page.keyboard.press("Escape");
  await expect(painel(page)).toHaveCount(0);
  await expect(times).toBeFocused();

  // (d) Sistemas no mesmo padrão; troca de seção dentro do painel; X fecha.
  await nav.getByRole("button", { name: "Sistemas", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Sistemas" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Adicionar sistema" })).toBeVisible();
  await page.waitForTimeout(250);
  await foto(page, "d-sistemas-sobre-canvas");
  await page.getByRole("tab", { name: "Gente" }).click();
  await expect(page.getByRole("button", { name: "Adicionar cargo", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Fechar cadastro" }).click();
  await expect(painel(page)).toHaveCount(0);

  // Clique fora (no canvas) fecha; clicar de novo no item da navegação também alterna.
  await times.click();
  await page.locator(".react-flow__pane").click({ position: { x: 200, y: 200 } });
  await expect(painel(page)).toHaveCount(0);
  await times.click();
  await times.click();
  await expect(painel(page)).toHaveCount(0);

  // Diálogo dentro do painel: Esc fecha só o diálogo; o painel continua.
  await times.click();
  await page.getByRole("button", { name: "Adicionar cargo", exact: true }).click();
  const excluir = painel(page).getByRole("button", { name: /^Excluir cargo / }).last();
  await excluir.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(painel(page)).toBeVisible();
  await page.keyboard.press("Escape");

  // Atalho do painel da etapa abre o mesmo painel lateral.
  await page.locator(".react-flow__node-etapa").first().click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Mostrar painel do fluxo" }).click();
  await page.getByTestId("linha-participam").getByRole("button", { expanded: false }).click();
  await page.getByRole("button", { name: "Abrir cadastro" }).click();
  await expect(page.getByRole("tab", { name: "Gente" })).toHaveAttribute("aria-selected", "true");
  // Esc logo após trocar de aba pode chegar antes do foco assentar: repete até fechar.
  await expect(async () => {
    await page.keyboard.press("Escape");
    await expect(painel(page)).toHaveCount(0, { timeout: 1000 });
  }).toPass({ timeout: 8000 });
  await page.getByRole("button", { name: "Fechar painel" }).click();

  // (c) Seletor de clientes: lista + ações, sem tela dedicada.
  await seletor(page).click();
  const menu = page.getByTestId("menu-clientes");
  await expect(menu).toBeVisible();
  for (const n of ["Novo cliente", "Exportar tudo (JSON)", "Importar backup"]) await expect(menu.getByRole("button", { name: n, exact: true })).toBeVisible();
  await expect(menu.getByRole("button", { name: /^Renomear cliente / }).first()).toBeVisible();
  await foto(page, "c-seletor-clientes");
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(seletor(page)).toBeFocused();

  // Criar e trocar de cliente pelo seletor; o título mostra onde estou.
  const anterior = (await page.getByRole("heading", { level: 1 }).textContent())!.trim();
  await seletor(page).click();
  await menu.getByRole("button", { name: "Novo cliente", exact: true }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByRole("textbox").fill("Cliente nav");
  await dlg.getByRole("button", { name: "Confirmar" }).click();
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Cliente nav", exact: true })).toBeVisible();
  await seletor(page).click();
  await menu.getByRole("button", { name: anterior }).first().click();
  await expect(page.getByRole("heading", { name: anterior, exact: true })).toBeVisible();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();

  // Recolher com [ devolve o canvas ≥ 90%.
  await page.locator(".react-flow__pane").click({ position: { x: 300, y: 300 } });
  await page.keyboard.press("[");
  await expect(nav).toHaveCount(0);
  expect(await areaCanvas(page)).toBeGreaterThanOrEqual(0.9);
  expect(erros).toEqual([]);
});

test("canvas-first no celular: navegação sobreposta e painel em largura total", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await abrir(page);
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  const nav = page.getByRole("complementary", { name: "Navegação" });
  await expect(nav).toBeVisible();
  await foto(page, "m1-navegacao");
  await nav.getByRole("button", { name: "Fechar navegação" }).click();
  await page.getByRole("button", { name: "Mais ações" }).click();
  await page.getByTestId("menu-gente").click();
  await expect(painel(page)).toBeVisible();
  await expect(nav).toHaveCount(0);
  await page.waitForTimeout(250);
  const box = (await painel(page).boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(388);
  expect(box.x + box.width).toBeLessThanOrEqual(391);
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(sobra).toBeLessThanOrEqual(0);
  await page.waitForTimeout(250);
  await foto(page, "m2-times");
  await page.getByRole("button", { name: "Fechar cadastro" }).click();
  await expect(painel(page)).toHaveCount(0);
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  expect(erros).toEqual([]);
});
