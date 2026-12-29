import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// Uso offline e atualização controlada (public/sw.js + RegistroSW).
const SW = readFileSync("public/sw.js", "utf8");
const VERSAO = SW.match(/CACHE_VERSAO = "([^"]+)"/)![1];
const VERSAO_ANTIGA = "expert-flow-v0.0.1";
/** O navegador só procura atualização alguns segundos depois de a página carregar. */
const ESPERA_ATUALIZACAO = { timeout: 30_000 };

function vigiar(page: Page) {
  const erros: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") erros.push(m.text()); });
  page.on("pageerror", (e) => erros.push(e.message));
  return erros;
}

/** Espera o service worker ativo e no controle da página (a instalação já guardou as páginas). */
const pronto = (page: Page) => page.waitForFunction(async () => {
  await navigator.serviceWorker.ready;
  return navigator.serviceWorker.controller?.state === "activated";
});

const caches = (page: Page) => page.evaluate(() => window.caches.keys());

const dadosSalvos = (page: Page) => page.evaluate(() => new Promise<{ clientes: { nome: string }[] } | undefined>((resolve, reject) => {
  const req = indexedDB.open("ops-blueprint-br");
  req.onerror = () => reject(req.error);
  req.onsuccess = () => {
    const get = req.result.transaction("workflow").objectStore("workflow").get("dados-v3");
    get.onsuccess = () => { req.result.close(); resolve(get.result); };
  };
}));

async function abrirModelo(page: Page) {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  await page.goto("/app?modelo=expedicao");
  await expect(page.getByRole("status").filter({ hasText: /^Salvo neste navegador$/ })).toBeVisible();
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
}

/**
 * Abre o editor com a versão A (antiga) instalada e depois "publica" a B, que é o sw.js real do servidor.
 * A ordem importa: o Playwright intercepta o primeiro registro do sw.js (pela rota do contexto), mas não a
 * busca de atualização feita pelo navegador. Assim a passagem A → B usa a atualização de verdade.
 */
async function abrirComVersaoAntiga(page: Page) {
  const rota = "**/sw.js";
  await page.context().route(rota, (r) =>
    r.fulfill({ contentType: "application/javascript; charset=utf-8", body: SW.replace(VERSAO, VERSAO_ANTIGA) }));
  await abrirModelo(page);
  await pronto(page);
  expect(await caches(page)).toEqual([VERSAO_ANTIGA]);
  await page.context().unroute(rota);
}

const marcar = (page: Page) => page.evaluate(() => { (window as unknown as { marca?: boolean }).marca = true; });
const marcada = (page: Page) => page.evaluate(() => (window as unknown as { marca?: boolean }).marca === true);

test("manifest, ícones e service worker são servidos e registram sem erro de CSP", async ({ page, request }) => {
  const erros = vigiar(page);
  const resposta = await request.get("/manifest.webmanifest");
  expect(resposta.status()).toBe(200);
  const manifest = await resposta.json();
  expect(manifest).toMatchObject({ name: "Expert Flow", short_name: "Expert Flow", lang: "pt-BR", start_url: "/", display: "standalone" });
  expect(manifest.icons.map((i: { sizes: string; purpose?: string }) => [i.sizes, i.purpose])).toEqual([
    ["192x192", undefined], ["512x512", undefined], ["512x512", "maskable"],
  ]);
  for (const icone of manifest.icons) {
    const imagem = await request.get(icone.src);
    expect(imagem.status(), icone.src).toBe(200);
    const png = await imagem.body();
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icone.src).toBe(icone.sizes);
  }
  expect((await request.get("/sw.js")).status()).toBe(200);

  await page.goto("/");
  await pronto(page);
  expect(await caches(page)).toEqual([VERSAO]);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", /manifest\.webmanifest/);
  // Primeira instalação não é atualização.
  await expect(page.getByTestId("aviso-versao")).toHaveCount(0);
  expect(erros).toEqual([]);
});

test("depois de visitar só a página inicial, todas as páginas abrem sem internet", async ({ page, context }) => {
  await page.goto("/");
  await pronto(page);
  await context.setOffline(true);

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Atual × Proposto");
  await abrirModelo(page);
  // Painel carregado sob demanda, nunca aberto com internet.
  await page.getByTitle("Visão do cliente").first().click();
  await expect(page.getByRole("heading", { name: "Não foi possível exibir esta página" })).toHaveCount(0);
  await expect(page.getByText("Carregando…")).toHaveCount(0);
  // O texto só aparece depois que os scripts da página rodam.
  for (const [rota, texto] of [["/relatorio", "Cliente ou fluxo não encontrado."], ["/compartilhar", "Visão compartilhada"]]) {
    await page.goto(rota);
    await expect(page.getByText(texto).first(), rota).toBeVisible();
  }
});

test("sem internet, o endereço de dados da rota (site estático) volta para a página", async ({ page, context }) => {
  await page.goto("/");
  await pronto(page);
  await context.setOffline(true);
  await page.goto("/relatorio.txt?cliente=x");
  await expect(page.getByText("Cliente ou fluxo não encontrado.")).toBeVisible();
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe("/relatorio?cliente=x");
  await page.goto("/index.txt");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Atual × Proposto");
});

test("com internet, a página vem da rede; o cache guarda só páginas e arquivos do app", async ({ page }) => {
  await page.goto("/app");
  await pronto(page);
  // Envenena o cache: se a página viesse dele, o texto apareceria.
  await page.evaluate(async (versao) => {
    const cache = await window.caches.open(versao);
    await cache.put("/", new Response("<h1>cópia velha</h1>", { headers: { "content-type": "text/html" } }));
  }, VERSAO);
  await page.goto("/#p=segredo");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Atual × Proposto");
  // E a cópia velha é trocada pela que acabou de chegar.
  await expect.poll(() => page.evaluate(async (versao) => (await (await (await window.caches.open(versao)).match("/"))!.text()).includes("cópia velha"), VERSAO)).toBe(false);
  const chaves = await page.evaluate(async (versao) => (await (await window.caches.open(versao)).keys()).map((r) => r.url), VERSAO);
  const origem = new URL(page.url()).origin;
  for (const chave of chaves) {
    expect(chave.startsWith(origem), chave).toBe(true);
    expect(chave).not.toMatch(/segredo|sw\.js|\?/);
  }
});

test("versão A → B: avisa, só atualiza no clique, limpa o cache antigo e preserva os dados", async ({ page }) => {
  await abrirComVersaoAntiga(page);
  const antes = await dadosSalvos(page);
  expect(antes?.clientes.length).toBeGreaterThan(0);

  await page.reload();
  const aviso = page.getByRole("status").filter({ hasText: "Nova versão disponível" });
  await expect(aviso).toBeVisible(ESPERA_ATUALIZACAO);
  await page.screenshot({ path: ".smoke/offline-sw/aviso.png" });

  // Sem clique, nada recarrega e a versão A segue ativa.
  await marcar(page);
  await page.waitForTimeout(2_000);
  expect(await marcada(page)).toBe(true);
  expect((await caches(page)).sort()).toEqual([VERSAO_ANTIGA, VERSAO].sort());

  await Promise.all([page.waitForEvent("load"), aviso.getByRole("button", { name: "Atualizar" }).click()]);
  await pronto(page);
  await expect.poll(() => caches(page)).toEqual([VERSAO]);
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
  await expect(aviso).toHaveCount(0);
  expect((await dadosSalvos(page))?.clientes).toEqual(antes!.clientes);
});

test("fechar o aviso não atualiza; atualizar em uma aba só avisa a outra", async ({ page, context }) => {
  await abrirComVersaoAntiga(page);
  await page.reload();
  const aviso = page.getByTestId("aviso-versao");
  await expect(aviso).toBeVisible(ESPERA_ATUALIZACAO);
  await aviso.getByRole("button", { name: "Fechar aviso de nova versão" }).click();
  await expect(aviso).toHaveCount(0);
  expect(await caches(page)).toContain(VERSAO_ANTIGA);

  await marcar(page);
  const outra = await context.newPage();
  await outra.goto("/");
  await Promise.all([outra.waitForEvent("load"), outra.getByTestId("aviso-versao").getByRole("button", { name: "Atualizar" }).click()]);
  await expect.poll(() => caches(outra)).toEqual([VERSAO]);

  // A aba com o editor aberto não recarrega sozinha: recebe o aviso e atualiza quando o usuário quiser.
  await expect(aviso).toBeVisible();
  expect(await marcada(page)).toBe(true);
  await Promise.all([page.waitForEvent("load"), aviso.getByRole("button", { name: "Atualizar" }).click()]);
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
  await expect(aviso).toHaveCount(0);
});
