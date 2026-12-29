import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function registro(page: Page) {
  return page.evaluate(() => new Promise<{ revisao: number; clientes: { fluxos: { nome: string }[] }[] }>((resolve, reject) => {
    const req = indexedDB.open("ops-blueprint-br");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const leitura = req.result.transaction("workflow").objectStore("workflow").get("dados-v3");
      leitura.onsuccess = () => resolve(leitura.result);
      leitura.onerror = () => reject(leitura.error);
      req.result.close();
    };
  }));
}

async function renomear(page: Page, nome: string) {
  await page.getByRole("button", { name: /^Renomear fluxo / }).first().click();
  await page.getByRole("textbox", { name: "Nome", exact: true }).fill(nome);
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
}

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false }));
  });
});

for (const canal of [true, false]) {
  test(`duas abas preservam edições ${canal ? "com" : "sem"} canal de avisos`, async ({ page, context }) => {
    if (!canal) await context.addInitScript(() => { Reflect.deleteProperty(window, "BroadcastChannel"); });
    await page.goto("/app");
    await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
    await expect(page.getByText("Salvo neste navegador", { exact: true })).toBeVisible();
    const inicial = await registro(page);
    const outra = await context.newPage();
    await outra.goto("/app");
    await outra.getByTestId("lista-fluxo-total").first().locator("..").locator("button").first().click();
    await outra.locator(".react-flow__node-etapa").first().click();
    await outra.locator(".react-flow__node-etapa").nth(1).click();
    await outra.waitForTimeout(800);
    expect(await registro(outra)).toEqual(inicial);
    const exportar = page.getByRole("button", { name: "Exportar esta aba" });
    await expect(exportar).toHaveCount(0);
    await renomear(outra, "Alteração da segunda aba");
    await expect.poll(async () => (await registro(outra)).revisao).toBeGreaterThan(inicial.revisao);
    if (!canal) await renomear(page, "Minha edição local");
    await expect(exportar).toBeVisible();
    const download = page.waitForEvent("download");
    await exportar.click();
    expect((await download).suggestedFilename()).toBe("expert-flow-esta-aba.json");
    const json = await readFile(await (await download).path(), "utf8");
    expect(JSON.parse(json).clientes).toBeTruthy();
    expect(json).not.toContain("Alteração da segunda aba");
    if (!canal) expect(json).toContain("Minha edição local");
    expect(JSON.stringify(await registro(page))).toContain("Alteração da segunda aba");
  });
}

test("recuperação avisa e cota cheia não interrompe o IndexedDB", async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByText("Salvo neste navegador", { exact: true })).toBeVisible();
  const inicial = await registro(page);
  await page.evaluate((dados) => {
    dados.clientes[0].fluxos[0].nome = "Fluxo recuperado";
    localStorage.setItem("opsbp:pendente:v1", JSON.stringify({ ...dados, revisao: dados.revisao + 1 }));
  }, inicial);
  await page.reload();
  await expect(page.getByText(/Recuperamos seus dados/)).toBeVisible();
  await expect(page.getByText("Salvo neste navegador", { exact: true })).toBeVisible();
  expect(JSON.stringify(await registro(page))).toContain("Fluxo recuperado");
  await page.evaluate(() => {
    const gravar = Storage.prototype.setItem;
    Storage.prototype.setItem = function (chave, valor) {
      if (chave === "opsbp:pendente:v1") throw new DOMException("Sem espaço", "QuotaExceededError");
      gravar.call(this, chave, valor);
    };
    document.addEventListener("click", (evento) => {
      if ((evento.target as Element).closest("button")?.textContent === "Confirmar") {
        setTimeout(() => window.dispatchEvent(new Event("pagehide")), 0);
      }
    }, true);
  });
  await renomear(page, "Salvo mesmo sem espaço");
  await expect(page.getByText(/Não foi possível guardar a cópia/)).toBeVisible();
  await expect.poll(async () => JSON.stringify(await registro(page))).toContain("Salvo mesmo sem espaço");
});

test("duas primeiras aberturas simultâneas usam o mesmo exemplo sem bloqueio", async ({ page, context }) => {
  const outra = await context.newPage();
  await Promise.all([page.goto("/app"), outra.goto("/app")]);
  for (const aba of [page, outra]) {
    await expect(aba.getByText("Salvo neste navegador", { exact: true })).toBeVisible();
  }
  expect((await registro(page)).revisao).toBe(1);
  await renomear(outra, "Primeira edição");
  await expect(page.getByRole("button", { name: "Exportar esta aba" })).toBeVisible();
});

test("downloads usam expert-flow-* e um arquivo blueprint-*.json antigo continua importando", async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByText("Salvo neste navegador", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /trocar ou gerenciar clientes|Escolher ou criar cliente/ }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar tudo (JSON)" }).click();
  const arquivo = await download;
  expect(arquivo.suggestedFilename()).toMatch(/^expert-flow-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const conteudo = await readFile(await arquivo.path());
  expect(JSON.parse(conteudo.toString("utf8")).app).toBe("ops-blueprint-br");

  await page.getByLabel("Arquivo de backup").setInputFiles({ name: "blueprint-backup-2026-12-01.json", mimeType: "application/json", buffer: conteudo });
  const dialogo = page.getByRole("dialog");
  await expect(dialogo).toContainText("Importar");
  await dialogo.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText(/importado/);
});
