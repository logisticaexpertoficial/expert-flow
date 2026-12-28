import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { criarCliente, criarFluxo } from "../src/lib/operacoes";

const valido = criarCliente("Íntegro");
valido.fluxos.push({ ...criarFluxo("Recuperado"), atual: { nodes: [{ id: "inicio", type: "inicio", position: { x: 0, y: 0 }, data: { label: "Início", tempoMinutos: 0, frequenciaMensal: 0, cargoId: null, custoHoraManual: null, sistemaIds: [], modo: "manual" } }], edges: [] } });
const bruto = { versao: 3, clientes: [valido, { ...valido, id: "invalido", nome: 42, cargos: "inválido" }] };
async function semear(page: import("@playwright/test").Page, registro: unknown = bruto, chave = "dados-v3") {
  await page.goto("/compartilhar");
  await page.evaluate(async ({ registro, chave }) => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("ops-blueprint-br", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("workflow");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const tx = req.result.transaction("workflow", "readwrite");
        tx.objectStore("workflow").put(registro, chave);
        tx.oncomplete = () => { req.result.close(); resolve(); };
      };
    });
  }, { registro, chave });
  await page.goto("/app");
}
test("erro: download original exato e recuperação sem sobrescrever, com quarentena exportável", async ({ page }) => {
  await semear(page);
  await expect(page.getByText("Não foi possível ler os dados salvos")).toBeVisible();
  await expect(page.locator("pre")).toContainText("nome");
  await expect(page.locator("pre")).toContainText("cargos");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar dados brutos (.json)", exact: true }).click();
  expect(await readFile((await (await download).path())!, "utf8")).toBe(JSON.stringify(bruto));
  await page.getByRole("button", { name: "Abrir só o que está íntegro" }).click();
  await expect(page.getByRole("button", { name: "Exportar quarentena" })).toBeVisible();
  await expect(page.locator(".react-flow__node-inicio")).toBeVisible();
  // Dá tempo às medições automáticas e ao debounce: nada disso autoriza sobrescrever o original.
  await page.waitForTimeout(900);
  const registro = await page.evaluate(() => new Promise((resolve) => {
    const r = indexedDB.open("ops-blueprint-br", 1);
    r.onsuccess = () => { const q = r.result.transaction("workflow").objectStore("workflow").get("dados-v3"); q.onsuccess = () => resolve(q.result); };
  }));
  expect(registro).toEqual(bruto);
  const quarentena = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar quarentena" }).click();
  const q = JSON.parse(await readFile((await (await quarentena).path())!, "utf8"));
  expect(q[0].invalidos[0].cliente).toEqual(bruto.clientes[1]);
  await page.reload();
  await expect(page.getByText("Não foi possível ler os dados salvos")).toBeVisible();
});
test("pendente é neutro; exportar backup elimina lembrete; compartilhar não mostra avisos", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  await page.goto("/app");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Salvo neste navegador");
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  const seletor = page.getByRole("button", { name: /trocar ou gerenciar clientes/ });
  await seletor.click();
  await page.getByRole("button", { name: "Novo cliente", exact: true }).click();
  await page.getByRole("textbox", { name: "Nome", exact: true }).fill("Backup");
  // Observa o texto durante a espera de 400 ms, sem depender da velocidade da asserção.
  await page.evaluate(() => {
    (window as unknown as { textos: string[] }).textos = [];
    new MutationObserver(() => (window as unknown as { textos: string[] }).textos.push(document.querySelector('[role="status"]')?.textContent ?? "")).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.getByTestId("aviso-backup")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { textos: string[] }).textos.some((t) => t.includes("Alterações pendentes…")))).toBe(true);
  await page.getByRole("button", { name: /trocar ou gerenciar clientes/ }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar tudo (JSON)", exact: true }).click();
  await download;
  await expect(page.getByTestId("aviso-backup")).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveAttribute("title", /Último backup: há 0 dias/);
  await page.goto("/compartilhar");
  await expect(page.getByRole("complementary", { name: "Proteção dos dados" })).toHaveCount(0);
});

test("recuperação de texto preserva original e avisa falha ao exportar quarentena", async ({ page }) => {
  const original = JSON.stringify(bruto, null, 2) + "\n";
  const erros: string[] = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  await semear(page, original);
  await page.getByRole("button", { name: "Abrir só o que está íntegro" }).click();
  const exportar = page.getByRole("button", { name: "Exportar quarentena" });
  await expect(exportar).toBeVisible();
  await expect(page.locator(".react-flow__node-inicio")).toBeVisible();
  expect(await page.evaluate(() => new Promise((resolve) => {
    const req = indexedDB.open("ops-blueprint-br", 1);
    req.onsuccess = () => {
      const leitura = req.result.transaction("workflow").objectStore("workflow").get("dados-v3");
      leitura.onsuccess = () => { req.result.close(); resolve(leitura.result); };
    };
  }))).toBe(original);
  await page.evaluate(() => {
    const getOriginal = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (chave) {
      if (chave === "quarentena-v1") throw new Error("[TESTE] Falha de leitura");
      return getOriginal.call(this, chave);
    };
  });
  await exportar.click();
  await expect(page.getByRole("alert").filter({ hasText: "Não foi possível exportar a quarentena" })).toHaveText("Não foi possível exportar a quarentena. Tente novamente.");
  expect(erros).toEqual([]);
});


test("dados-v2: exportação bruta preserva espaços e quebras do JSON armazenado como texto", async ({ page }) => {
  const original = '{  "versao": 2,\n "clientes": [] }\n';
  await semear(page, original, "dados-v2");
  await expect(page.getByText("Não foi possível ler os dados salvos")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar dados brutos (.json)", exact: true }).click();
  expect(await readFile((await (await download).path())!, "utf8")).toBe(original);
});

test("persistência negada: avisa uma vez e mantém a dispensa após recarregar", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    Object.defineProperty(navigator.storage, "persisted", { value: async () => false, configurable: true });
    Object.defineProperty(navigator.storage, "persist", { value: async () => false, configurable: true });
  });
  await page.goto("/app");
  const aviso = page.getByRole("complementary", { name: "Proteção dos dados" });
  await expect(aviso).toHaveCount(1);
  await expect(aviso).toContainText("Seus dados ficam só neste navegador. Baixe uma cópia de segurança.");
  await expect(aviso.getByRole("button", { name: "Exportar agora" })).toBeVisible();
  await aviso.getByRole("button", { name: "Dispensar aviso" }).click();
  await expect(aviso).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await expect(aviso).toHaveCount(0);
});
