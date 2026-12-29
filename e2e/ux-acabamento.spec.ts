import { expect, test, type Page } from "@playwright/test";

// Frente 3: metadados de compartilhamento, robots/sitemap, "Ajuda e guias" e larguras de /relatorio e /compartilhar.

const SITE = "https://flow.logisticaexpert.com.br";
const SECOES = ["Visão geral", "Primeiros passos", "Backup e dados", "Relatório e compartilhamento", "Solução de problemas", "Atalhos de teclado"];

function vigiar(page: Page) {
  const erros: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") erros.push(m.text()); });
  page.on("pageerror", (e) => erros.push(e.message));
  return erros;
}
const sobraLateral = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

async function percorrerSecoes(page: Page) {
  const dialogo = page.getByRole("dialog", { name: "Ajuda e guias" });
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByRole("tab")).toHaveText(SECOES);
  for (const nome of SECOES) {
    await dialogo.getByRole("tab", { name: nome }).click();
    await expect(dialogo.getByRole("tabpanel", { name: nome }).getByRole("heading", { name: nome })).toBeVisible();
    // O texto rola dentro do painel, nunca para o lado.
    expect(await dialogo.getByRole("tabpanel").evaluate((e) => e.scrollWidth - e.clientWidth), nome).toBeLessThanOrEqual(0);
  }
  return dialogo;
}

test("robots.txt e sitemap.xml", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain("Allow: /");
  expect(await robots.text()).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect([...(await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]))
    .toEqual(["/", "/app", "/relatorio", "/compartilhar"].map((r) => SITE + r));
});

test("página inicial: metadados, imagem, guias no rodapé e valores de referência", async ({ page, request }) => {
  await page.goto("/");
  const meta = (chave: string) => page.locator(`meta[property="${chave}"], meta[name="${chave}"]`);
  await expect(meta("og:title")).toHaveAttribute("content", /Atual × Proposto/);
  await expect(meta("og:description")).toHaveAttribute("content", /Mapeie processos/);
  await expect(meta("og:site_name")).toHaveAttribute("content", "Expert Flow");
  await expect(meta("og:locale")).toHaveAttribute("content", "pt_BR");
  await expect(meta("og:image")).toHaveAttribute("content", `${SITE}/og-image.png`);
  await expect(meta("twitter:card")).toHaveAttribute("content", "summary_large_image");
  await expect(meta("twitter:image")).toHaveAttribute("content", `${SITE}/og-image.png`);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`^${SITE}/?$`));

  const imagem = await request.get("/og-image.png");
  expect(imagem.status()).toBe(200);
  expect(imagem.headers()["content-type"]).toContain("image/png");
  const bytes = await imagem.body();
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);

  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Guias de uso" }))
    .toHaveAttribute("href", "https://github.com/logisticaexpertoficial/expert-flow/tree/main/docs/guias");
  for (const valor of ["R$ 33.197,40", "R$ 30.507,42", "R$ 2.689,98"]) await expect(page.getByTestId("previa-hero")).toContainText(valor);
});

test.describe("ajuda no computador", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("abre pelo menu Mais ações, navega por teclado e devolve o foco", async ({ page }) => {
    const erros = vigiar(page);
    await page.goto("/app");
    await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
    await page.getByRole("button", { name: "Mostrar navegação" }).click();
    const mais = page.getByRole("button", { name: "Mais ações", exact: true });
    const abrir = async () => {
      await mais.click();
      await expect(page.getByRole("menuitem", { name: "Ajuda e guias" })).toHaveCount(1);
      await page.getByRole("menuitem", { name: "Ajuda e guias" }).click();
    };
    await abrir();
    const dialogo = await percorrerSecoes(page);
    await page.keyboard.press("ArrowDown"); // da última volta à primeira
    await expect(dialogo.getByRole("tab", { name: "Visão geral" })).toBeFocused();
    await expect(dialogo.getByRole("tab", { name: "Visão geral" })).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Escape");
    await expect(dialogo).toHaveCount(0);
    await expect(mais).toBeFocused();
    await abrir();
    await dialogo.getByRole("button", { name: "Fechar" }).click();
    await expect(dialogo).toHaveCount(0);
    expect(erros).toEqual([]);
  });

  test("teclas dentro da ajuda não mexem no desenho", async ({ page }) => {
    await page.goto("/app");
    const cards = page.locator(".react-flow__node-etapa");
    await expect(cards.first()).toBeVisible();
    await page.getByRole("button", { name: "Mostrar navegação" }).click();
    await cards.first().click();
    await expect(page.locator(".react-flow__node.selected")).toHaveCount(1);
    const total = await page.locator(".react-flow__node").count();
    await page.getByRole("button", { name: "Mais ações", exact: true }).click();
    await page.getByRole("menuitem", { name: "Ajuda e guias" }).click();
    await expect(page.getByRole("tab", { name: "Visão geral" })).toBeFocused();
    await expect(page.locator(".react-flow__node.selected")).toHaveCount(1);
    for (const tecla of ["Delete", "Backspace", "["]) await page.keyboard.press(tecla);
    await page.waitForTimeout(300);
    await expect(page.locator(".react-flow__node")).toHaveCount(total);
    await expect(page.getByRole("complementary", { name: "Navegação" })).toBeVisible();
  });
});

test.describe("celular 390×844", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("ajuda abre pelo menu, mostra as seções e fecha", async ({ page }) => {
    const erros = vigiar(page);
    await page.goto("/app");
    const mais = page.getByRole("button", { name: "Mais ações", exact: true });
    const abrir = async () => {
      await mais.tap();
      await expect(page.getByRole("menuitem", { name: "Ajuda e guias" })).toHaveCount(1);
      await page.getByRole("menuitem", { name: "Ajuda e guias" }).tap();
    };
    await abrir();
    const dialogo = await percorrerSecoes(page);
    for (const alvo of await dialogo.getByRole("button").or(dialogo.getByRole("tab")).or(dialogo.getByRole("link")).all())
      expect(Math.round((await alvo.boundingBox())!.height)).toBeGreaterThanOrEqual(44);
    expect(await sobraLateral(page)).toBeLessThanOrEqual(0);
    await dialogo.getByRole("button", { name: "Fechar" }).tap();
    await expect(dialogo).toHaveCount(0);
    await abrir();
    await expect(dialogo).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialogo).toHaveCount(0);
    expect(erros).toEqual([]);
  });

  test("relatório e link compartilhado cabem na largura, em todos os modelos", async ({ page }) => {
    await page.goto("/relatorio");
    expect((await page.getByRole("link", { name: "← Voltar" }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.goto("/app?modelo=expedicao");
    await page.getByRole("button", { name: "Entregar ao cliente" }).tap();
    const previa = page.getByTestId("abrir-compartilhado");
    await expect(previa).toHaveAttribute("href", /#p=/);
    const linkSemValores = (await previa.getAttribute("href"))!;
    await page.getByTestId("modo-completo").check();
    // O link é recalculado de forma assíncrona: logo após marcar, o href ainda é o antigo e depois some até o novo ficar pronto.
    let link = "";
    await expect.poll(async () => {
      link = (await previa.getAttribute("href")) ?? "";
      return link.includes("#p=") && link !== linkSemValores;
    }, { message: "link com valores em R$ pronto" }).toBe(true);
    await page.getByRole("link", { name: "Relatório para o cliente" }).tap();
    for (const modelo of ["estrategico", "tatico", "operacional", "personalizado"]) {
      await page.getByTestId(`modelo-${modelo}`).tap();
      await expect(page.getByTestId(`modelo-${modelo}`)).toHaveAttribute("aria-checked", "true");
      expect(await sobraLateral(page), modelo).toBeLessThanOrEqual(0);
    }
    // O quadro executivo aparece inteiro, sem precisar rolar para ver a variação.
    const quadro = page.getByTestId("quadro-executivo");
    expect(await quadro.evaluate((e) => e.parentElement!.scrollWidth - e.parentElement!.clientWidth)).toBeLessThanOrEqual(0);
    await page.goto(link);
    await expect(page.getByTestId("selo-somente-leitura")).toBeVisible();
    await expect(quadro).toContainText("R$ 33.197,40");
    expect(await sobraLateral(page)).toBeLessThanOrEqual(0);
  });
});
