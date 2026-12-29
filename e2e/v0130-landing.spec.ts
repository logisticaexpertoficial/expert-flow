import { expect, test, type Page } from "@playwright/test";
import { criarClienteDeModelo, MODELOS, type IdModelo } from "../src/lib/modelos";
import { VERSAO_DADOS } from "../src/lib/tipos";
import { versaoApp } from "../src/lib/versao";

// v0.13.0 — página inicial em "/" e editor em "/app". Capturas em .smoke/v0130/.
const siglas = new RegExp([[97, 112, 105, 99, 115], [97, 115, 99, 109]].map((c) => String.fromCharCode(...c)).join("|"), "i");

function vigiar(page: Page) {
  const erros: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") erros.push(m.text()); });
  page.on("pageerror", (e) => erros.push(e.message));
  return erros;
}

const clientesSalvos = (page: Page) => page.evaluate(async () => {
  if (!(await indexedDB.databases()).some((d) => d.name === "ops-blueprint-br")) return null;
  return new Promise<{ nome: string; origemModelo?: string }[] | null>((resolve, reject) => {
    const req = indexedDB.open("ops-blueprint-br");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const get = req.result.transaction("workflow").objectStore("workflow").get("dados-v3");
      get.onsuccess = () => { req.result.close(); resolve(get.result?.clientes ?? null); };
    };
  });
});
const nomes = async (page: Page) => (await clientesSalvos(page))?.map((c) => c.nome);

for (const [largura, altura] of [[1440, 900], [1280, 800], [390, 844], [360, 800], [320, 640]]) {
  test(`página inicial em ${largura}x${altura}: sem erros nem rolagem horizontal`, async ({ page }) => {
    const erros = vigiar(page);
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Atual × Proposto");
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: `.smoke/v0130/landing-${largura}.png` });
    await page.screenshot({ path: `.smoke/v0130/landing-${largura}-inteira.png`, fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    if (largura > 390) {
      for (const alvo of [page.getByRole("heading", { level: 1 }), page.getByTestId("acoes-hero"), page.getByTestId("previa-hero")]) {
        const caixa = (await alvo.boundingBox())!;
        expect(caixa.y + caixa.height).toBeLessThanOrEqual(altura);
      }
    }
    const ancoras = page.getByRole("navigation", { name: "Seções da página" });
    for (const nome of ["Como funciona", "Modelos", "Privacidade"]) {
      await expect(ancoras.getByRole("link", { name: nome })).toBeVisible();
    }
    // "Atual × Proposto" nunca quebra no meio.
    expect(await page.locator("h1 span").evaluate((e) => e.getClientRects().length)).toBe(1);
    await ancoras.getByRole("link", { name: "Modelos" }).click();
    const cabecalho = (await page.locator("header").boundingBox())!;
    await expect.poll(async () => (await page.locator("#modelos").boundingBox())!.y).toBeGreaterThanOrEqual(cabecalho.height - 2);
    expect(erros).toEqual([]);
  });
}

test("conteúdo da proposta e visitar a página não grava nada", async ({ page }) => {
  await page.goto("/");
  const corpo = page.locator("body");
  await expect(corpo).toContainText("R$ 2.689,98/mês");
  await expect(corpo).toContainText("O que você faz em minutos");
  await expect(corpo).toContainText(`v${versaoApp}`);
  expect(versaoApp).toBe("0.15.0");
  await expect(page.locator("footer")).toContainText("Licença MIT ou Apache 2.0");
  expect(await corpo.innerText()).not.toMatch(siglas);
  for (const m of MODELOS) await expect(page.getByTestId(`landing-modelo-${m.id}`)).toHaveAttribute("href", `/app?modelo=${m.id}`);
  await expect(page.getByRole("link", { name: "Explorar exemplo pronto" })).toHaveAttribute("href", "/app?modelo=expedicao");
  await expect(page.getByTestId("acoes-hero").getByRole("link", { name: "Começar do zero" })).toHaveAttribute("href", "/app?novo=1");
  await expect(page.getByRole("link", { name: "Continuar meu trabalho" })).toHaveCount(0);
  await page.waitForTimeout(800);
  await expect(page.getByTestId("acoes-hero")).toBeVisible();
  expect(await page.evaluate(async () => ({
    bancos: (await indexedDB.databases()).map((d) => d.name),
    local: localStorage.length,
    sessao: sessionStorage.length,
  }))).toEqual({ bancos: [], local: 0, sessao: 0 });
});

test("modelo abre no editor em navegador zerado, sem o exemplo inicial, e F5 não duplica", async ({ page }) => {
  const erros = vigiar(page);
  await page.goto("/");
  await page.getByTestId("landing-modelo-recebimento").click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { name: "Recebimento — Armazém" })).toBeVisible();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await expect.poll(() => nomes(page)).toEqual(["Recebimento — Armazém"]);
  await page.reload();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.goto("/app?modelo=recebimento");
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { name: "Recebimento — Armazém" })).toBeVisible();
  expect(await nomes(page)).toEqual(["Recebimento — Armazém"]);
  expect(erros).toEqual([]);
});

test("com dados salvos: continuar, modelo acrescentado sem sobrescrever e volta à página inicial", async ({ page }) => {
  await page.goto("/app");
  await expect.poll(() => nomes(page)).toEqual(["Clínica Exemplo"]);
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  await page.getByRole("link", { name: "Expert Flow", exact: true }).click();
  await expect(page.getByRole("link", { name: "Continuar meu trabalho" })).toBeVisible();
  // Navegação interna, com os dados já carregados na memória.
  await page.getByTestId("landing-modelo-pcp").click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { name: "PCP — Planejamento e controle da produção" })).toBeVisible();
  await expect.poll(() => nomes(page)).toEqual(["Clínica Exemplo", "PCP — Planejamento e controle da produção"]);
  // Carga completa da página, e o modelo escolhido continua aberto depois do F5.
  await page.goto("/app?modelo=devolucoes");
  await expect(page.getByRole("heading", { name: "Devoluções — Logística reversa" })).toBeVisible();
  await expect.poll(async () => (await nomes(page))?.length).toBe(3);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Devoluções — Logística reversa" })).toBeVisible();
  await page.goto("/");
  await page.getByRole("link", { name: "Continuar meu trabalho" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { name: "Devoluções — Logística reversa" })).toBeVisible();
});

test("começar do zero em navegador zerado: cliente em branco, sem exemplo", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("acoes-hero").getByRole("link", { name: "Começar do zero" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByTestId("estado-vazio-sem-fluxo")).toBeVisible();
  await expect(page.locator(".react-flow__node")).toHaveCount(0);
  await expect.poll(() => nomes(page)).toEqual(["Novo cliente"]);
  await page.goto("/app?novo=1");
  await expect(page.getByTestId("estado-vazio-sem-fluxo")).toBeVisible();
  expect(await nomes(page)).toEqual(["Novo cliente"]);
});

test("começar do zero com dados salvos preserva o que existe; modelo inválido segue o padrão", async ({ page }) => {
  const erros = vigiar(page);
  await page.goto("/app?modelo=nao-existe");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await expect.poll(() => nomes(page)).toEqual(["Clínica Exemplo"]);
  await page.goto("/app?novo=1");
  await expect(page.getByTestId("estado-vazio-sem-fluxo")).toBeVisible();
  await expect.poll(() => nomes(page)).toEqual(["Clínica Exemplo", "Novo cliente"]);
  expect(erros).toEqual([]);
});

test("retorno de login antigo em / segue para o editor com a query", async ({ page }) => {
  await page.goto("/?code=abc&state=xyz");
  await expect(page).toHaveURL(/\/app\?code=abc&state=xyz$/);
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
});

test("voltar do relatório leva ao editor", async ({ page }) => {
  await page.goto("/relatorio?cliente=x&fluxo=y");
  await page.getByRole("link", { name: "← Voltar" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app?modelo=expedicao");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  await page.getByRole("link", { name: /Voltar ao Expert Flow/ }).click();
  await expect(page).toHaveURL(/\/app$/);
});

test("modelo com vários fluxos abre o ciclo do pedido em navegador zerado, também após F5", async ({ page }) => {
  await page.goto("/app?modelo=armazem");
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
  const aberto = () => page.evaluate(() => JSON.parse(localStorage.getItem("opsbp:sessao:v1") ?? "null")?.fluxoId);
  const ultimo = () => page.evaluate(async () => new Promise<string>((resolve) => {
    const req = indexedDB.open("ops-blueprint-br");
    req.onsuccess = () => {
      const get = req.result.transaction("workflow").objectStore("workflow").get("dados-v3");
      get.onsuccess = () => { req.result.close(); resolve(get.result.clientes[0].fluxos.at(-1).id); };
    };
  }));
  await expect.poll(aberto).toBe(await ultimo());
  await page.reload();
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
  expect(await aberto()).toBe(await ultimo());
});

/** Simula outra aba que grava antes da carga inicial desta: a primeira gravação vira "conflito". */
async function outraAbaGravaAntes(page: Page, id: IdModelo) {
  await page.addInitScript((registro) => {
    const original = IDBDatabase.prototype.transaction;
    let feito = false;
    IDBDatabase.prototype.transaction = function (...args: Parameters<IDBDatabase["transaction"]>) {
      if (!feito && args[1] === "readwrite") {
        feito = true;
        // Transações de escrita rodam na ordem de criação: esta chega antes da do app.
        original.call(this, "workflow", "readwrite").objectStore("workflow").put(registro, "dados-v3");
      }
      return original.apply(this, args);
    };
  }, { versao: VERSAO_DADOS, clientes: [criarClienteDeModelo(id)], revisao: 1, aba: "outra" });
}

test("conflito na gravação inicial: o atalho é reaplicado sobre os dados da outra aba", async ({ page }) => {
  await outraAbaGravaAntes(page, "pcp");
  await page.goto("/app?modelo=recebimento");
  await expect(page.getByRole("heading", { name: "Recebimento — Armazém" })).toBeVisible();
  await expect.poll(() => nomes(page)).toEqual(["PCP — Planejamento e controle da produção", "Recebimento — Armazém"]);
});

test("conflito com a outra aba no mesmo modelo não duplica", async ({ page }) => {
  await outraAbaGravaAntes(page, "recebimento");
  await page.goto("/app?modelo=recebimento");
  await expect(page.getByRole("heading", { name: "Recebimento — Armazém" })).toBeVisible();
  await page.waitForTimeout(800);
  expect(await nomes(page)).toEqual(["Recebimento — Armazém"]);
});

test("duas abas juntas em navegador zerado: um só cliente do modelo", async ({ page, context }) => {
  const outra = await context.newPage();
  await Promise.all([page.goto("/app?modelo=pcp"), outra.goto("/app?modelo=pcp")]);
  for (const aba of [page, outra]) await expect(aba.getByRole("heading", { name: "PCP — Planejamento e controle da produção" })).toBeVisible();
  await page.waitForTimeout(800);
  expect(await nomes(page)).toEqual(["PCP — Planejamento e controle da produção"]);
});

test("Ctrl+Z ao chegar não remove o cliente aberto pelo atalho", async ({ page }) => {
  await page.goto("/app");
  await expect.poll(() => nomes(page)).toEqual(["Clínica Exemplo"]);
  await page.goto("/app?modelo=pcp");
  await expect(page.getByRole("heading", { name: "PCP — Planejamento e controle da produção" })).toBeVisible();
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(800);
  await expect(page.getByRole("heading", { name: "PCP — Planejamento e controle da produção" })).toBeVisible();
  expect(await nomes(page)).toEqual(["Clínica Exemplo", "PCP — Planejamento e controle da produção"]);
});

test("botões do topo só aparecem já com o rótulo final", async ({ page }) => {
  await page.goto("/app");
  await expect.poll(() => nomes(page)).toEqual(["Clínica Exemplo"]);
  // Registra o primeiro texto que ficou visível.
  await page.addInitScript(() => {
    new MutationObserver((_, obs) => {
      const e = document.querySelector("[data-testid=acoes-hero]");
      if (e && getComputedStyle(e).visibility === "visible") {
        (window as unknown as { primeiro: string }).primeiro = e.querySelector("a")!.textContent!;
        obs.disconnect();
      }
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  await page.goto("/");
  await expect(page.getByTestId("acoes-hero")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { primeiro: string }).primeiro)).toBe("Continuar meu trabalho");
});
