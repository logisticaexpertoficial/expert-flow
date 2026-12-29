import { expect, test, type Browser, type Page } from "@playwright/test";
import { codificarPacote, criarPacote } from "../src/lib/compartilhar";
import { CHAVE_IDIOMA, traduzir, type Chave, type Idioma } from "../src/lib/i18n";
import { MODELOS_EN } from "../src/lib/i18n/modelosEn";
import { criarClienteDeModelo, MODELOS } from "../src/lib/modelos";

// v0.16.0 — interface em pt-BR (padrão) e inglês, por escolha no seletor ou pelo idioma do navegador.
const IDIOMAS: Idioma[] = ["pt-BR", "en"];
const ROTA_404 = "/rota-inexistente-i18n";

/** Erros de console e de página. O próprio 404 do documento pedido de propósito não conta. */
function vigiar(page: Page) {
  const erros: string[] = [];
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    if (m.location().url.endsWith(ROTA_404) && /status of 404/.test(m.text())) return;
    erros.push(m.text());
  });
  page.on("pageerror", (e) => erros.push(e.message));
  return erros;
}

const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
const salvo = (page: Page) => page.evaluate((chave) => localStorage.getItem(chave), CHAVE_IDIOMA);
const rolagemHorizontal = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const tituloHero = (idioma: Idioma) => `${traduzir(idioma, "landing.h1.antes")} ${traduzir(idioma, "landing.h1.destaque")}${traduzir(idioma, "landing.h1.depois")}`;

const ROTAS: { rota: string; confere: (page: Page, idioma: Idioma) => Promise<void> }[] = [
  {
    rota: "/",
    confere: async (page, idioma) => {
      await expect(h1(page)).toHaveText(tituloHero(idioma));
      await expect(page).toHaveTitle(traduzir(idioma, "meta.inicio.titulo"));
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", traduzir(idioma, "meta.inicio.descricao"));
    },
  },
  {
    rota: "/app",
    confere: async (page, idioma) => {
      await expect(page.getByRole("button", { name: traduzir(idioma, "entregar.titulo"), exact: true })).toBeVisible();
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", traduzir(idioma, "meta.app.descricao"));
    },
  },
  {
    rota: "/relatorio",
    confere: async (page, idioma) => {
      await expect(h1(page)).toHaveText(traduzir(idioma, "relatorio.indisponivel"));
      await expect(page.getByTestId("seletor-idioma")).toBeVisible();
    },
  },
  {
    rota: "/compartilhar",
    confere: async (page, idioma) => {
      await expect(h1(page)).toHaveText(traduzir(idioma, "compartilhar.titulo"));
      await expect(page.getByTestId("seletor-idioma")).toBeVisible();
    },
  },
  {
    rota: ROTA_404,
    confere: async (page, idioma) => {
      await expect(h1(page)).toHaveText(traduzir(idioma, "naoEncontrada.titulo"));
      await expect(page).toHaveTitle(traduzir(idioma, "meta.naoEncontrada.titulo"));
    },
  },
];

for (const idioma of IDIOMAS) {
  for (const { rota, confere } of ROTAS) {
    test(`${rota} em ${idioma}: textos, lang e zero erros`, async ({ page }) => {
      const erros = vigiar(page);
      if (idioma === "en") await page.addInitScript((chave) => localStorage.setItem(chave, "en"), CHAVE_IDIOMA);
      const resposta = await page.goto(rota);
      expect(resposta?.status()).toBe(rota === ROTA_404 ? 404 : 200);
      await expect(page.locator("html")).toHaveAttribute("lang", idioma);
      await confere(page, idioma);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("html")).toHaveAttribute("lang", idioma);
      expect(erros).toEqual([]);
    });
  }
}

test("o HTML do servidor sai em pt-BR mesmo para navegador em inglês", async ({ request }) => {
  const html = await (await request.get("/", { headers: { "accept-language": "en-US,en" } })).text();
  expect(html).toContain('lang="pt-BR"');
  expect(html).toContain(traduzir("pt-BR", "landing.h1.antes"));
});

test("seletor da página inicial: troca na hora, grava a escolha, resiste ao F5 e vale nas outras rotas", async ({ page }) => {
  const erros = vigiar(page);
  await page.goto("/");
  await expect(h1(page)).toHaveText(tituloHero("pt-BR"));
  await expect(page.getByTestId("idioma-pt")).toHaveAttribute("aria-pressed", "true");
  expect(await salvo(page)).toBeNull();

  await page.getByTestId("idioma-en").click();
  await expect(h1(page)).toHaveText(tituloHero("en"));
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByTestId("idioma-en")).toHaveAttribute("aria-pressed", "true");
  expect(await salvo(page)).toBe("en");
  for (const m of MODELOS) await expect(page.getByTestId(`landing-modelo-${m.id}`)).toContainText(MODELOS_EN[m.id].nome);

  await page.reload();
  await expect(h1(page)).toHaveText(tituloHero("en"));
  expect(await salvo(page)).toBe("en");
  await page.goto("/compartilhar");
  await expect(h1(page)).toHaveText(traduzir("en", "compartilhar.titulo"));

  await page.getByTestId("idioma-pt").click();
  await expect(h1(page)).toHaveText(traduzir("pt-BR", "compartilhar.titulo"));
  expect(await salvo(page)).toBe("pt-BR");
  await page.reload();
  await expect(h1(page)).toHaveText(traduzir("pt-BR", "compartilhar.titulo"));
  expect(erros).toEqual([]);
});

test("seletor do editor: troca o idioma sem mudar o desenho nem os dados", async ({ page }) => {
  const erros = vigiar(page);
  await page.goto("/app?modelo=expedicao");
  const etapas = page.locator(".react-flow__node-etapa");
  await expect(etapas.first()).toBeVisible();
  const nome = await h1(page).textContent();
  await page.getByRole("button", { name: traduzir("pt-BR", "app.mostrarNav") }).click();
  await expect(page.getByTestId("idioma-en")).toBeVisible();
  // O desenho só monta o que está à vista: conta depois de a navegação estreitar a área.
  await page.waitForTimeout(800);
  const quantas = await etapas.count();
  await page.getByTestId("idioma-en").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("button", { name: traduzir("en", "entregar.titulo"), exact: true })).toBeVisible();
  await expect(etapas).toHaveCount(quantas);
  // O nome do cliente é dado da pessoa: não é traduzido.
  expect(await h1(page).textContent()).toBe(nome);
  expect(erros).toEqual([]);
});

test("relatório e visão compartilhada em inglês, com valores ainda em R$", async ({ page }) => {
  const erros = vigiar(page);
  const cliente = criarClienteDeModelo("expedicao");
  const codigo = await codificarPacote(criarPacote(cliente, cliente.fluxos[0]!.id, { semCustos: false }));
  await page.goto(`/compartilhar#p=${codigo}`);
  await expect(page.getByTestId("selo-somente-leitura")).toHaveText(traduzir("pt-BR", "compartilhar.somenteLeitura"));
  await page.getByTestId("idioma-en").click();
  await expect(page.getByTestId("selo-somente-leitura")).toHaveText(traduzir("en", "compartilhar.somenteLeitura"));
  await expect(page.getByTestId("quadro-executivo")).toContainText(traduzir("en", "comparativo.indicador"));
  await expect(page.getByTestId("quadro-executivo")).toContainText("R$");

  await page.goto("/app?modelo=expedicao");
  await page.getByRole("button", { name: traduzir("en", "entregar.titulo"), exact: true }).click();
  await page.getByRole("link", { name: traduzir("en", "entregar.relatorioCliente") }).click();
  await expect(page.getByTestId("capa")).toBeVisible();
  await expect(page.getByRole("button", { name: traduzir("en", "relatorio.imprimir") })).toBeVisible();
  await expect(page.getByTestId("quadro-executivo")).toContainText(traduzir("en", "comum.proposto"));
  // Na impressão o seletor não aparece.
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("seletor-idioma")).toBeHidden();
  expect(erros).toEqual([]);
});

/** Navegador zerado com o idioma pedido, sem escolha salva. */
async function comNavegador(browser: Browser, locale: string, uso: (page: Page) => Promise<void>) {
  const contexto = await browser.newContext({ locale });
  try { await uso(await contexto.newPage()); } finally { await contexto.close(); }
}

test("navegador em en-US sem escolha salva abre em inglês, sem gravar nada", async ({ browser }) => {
  await comNavegador(browser, "en-US", async (page) => {
    const erros = vigiar(page);
    await page.goto("/");
    await expect(h1(page)).toHaveText(tituloHero("en"));
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
    // Quem escolhe português continua em português, mesmo com o navegador em inglês.
    await page.getByTestId("idioma-pt").click();
    await page.reload();
    await expect(h1(page)).toHaveText(tituloHero("pt-BR"));
    await page.waitForLoadState("networkidle");
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    for (const [rota, chave] of [["/relatorio", "relatorio.indisponivel"], [ROTA_404, "naoEncontrada.titulo"]] as [string, Chave][]) {
      await page.goto(rota);
      await expect(h1(page)).toHaveText(traduzir("pt-BR", chave));
    }
    expect(erros).toEqual([]);
  });
});

test("navegador em espanhol fica no padrão pt-BR", async ({ browser }) => {
  await comNavegador(browser, "es-ES", async (page) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await expect(h1(page)).toHaveText(tituloHero("pt-BR"));
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  });
});

for (const [largura, altura] of [[1280, 800], [390, 844]] as const) {
  test(`página inicial em inglês em ${largura}x${altura}: sem rolagem horizontal nem erros`, async ({ page }) => {
    const erros = vigiar(page);
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto("/");
    await page.getByTestId("idioma-en").click();
    await expect(h1(page)).toHaveText(tituloHero("en"));
    await page.waitForLoadState("networkidle");
    expect(await rolagemHorizontal(page)).toBeLessThanOrEqual(0);
    await page.reload();
    await expect(h1(page)).toHaveText(tituloHero("en"));
    await page.waitForLoadState("networkidle");
    expect(await rolagemHorizontal(page)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `.smoke/v0160/landing-en-${largura}.png`, fullPage: true });
    expect(erros).toEqual([]);
  });
}
