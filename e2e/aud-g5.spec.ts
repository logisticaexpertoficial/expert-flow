import { expect, test } from "@playwright/test";
import { writeFileSync } from "node:fs";

// Arquivo local evita transportar 20 MB pelo protocolo do navegador a cada teste.
const arquivoGrande = `/tmp/[TESTE]-obp-g5-${process.pid}.json`;
writeFileSync(arquivoGrande, Buffer.alloc(20 * 1024 * 1024 + 1, " "));

test("CSP ativa, compartilhamento e recusa de .obp maior que 20 MB", async ({ page }) => {
  const erros: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") erros.push(m.text()); });
  page.on("pageerror", (e) => erros.push(e.message));
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  const resposta = await page.goto("/app");
  expect(resposta!.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(resposta!.headers()["x-powered-by"]).toBeUndefined();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  const dialogo = page.getByRole("dialog", { name: "Entregar ao cliente" });
  await expect(dialogo).toContainText("não expira");
  await expect(dialogo).toContainText("histórico");
  await dialogo.getByTestId("modo-completo").check(); // P2: padrão é sem R$; este teste cobre o modo completo.
  const link = dialogo.getByTestId("abrir-compartilhado");
  await expect(link).toHaveAttribute("href", /#p=.+/);
  await page.goto((await link.getAttribute("href"))!);
  await expect(page.getByTestId("selo-somente-leitura")).toBeVisible();
  await expect(page.getByTestId("quadro-executivo")).toContainText("Total (R$/mês)");
  await page.goto("/compartilhar");
  await page.getByLabel("Arquivo de compartilhamento").setInputFiles(arquivoGrande, { timeout: 30_000 });
  await expect(page.getByTestId("erro-compartilhamento")).toContainText("limite de 20 MB");
  expect(erros).toEqual([]);
});

test("backup grande é recusado antes de importar", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false }));
  });
  await page.goto("/app");
  await page.getByLabel("Arquivo de backup", { exact: true }).setInputFiles(arquivoGrande, { timeout: 30_000 });
  await expect(page.getByRole("dialog")).toContainText("limite de 20 MB");
});

test("texto local acima do limite gera aviso e permanece no banco", async ({ page }) => {
  await page.addInitScript(async () => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    if (sessionStorage.getItem("[TESTE] preparado")) return;
    const req = indexedDB.open("ops-blueprint-br", 1);
    await new Promise<void>((resolve, reject) => {
      req.onupgradeneeded = () => req.result.createObjectStore("workflow");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("workflow", "readwrite");
        tx.objectStore("workflow").put({
          versao: 3, clientes: [{
            id: "teste", nome: "Texto preservado", cargos: [], sistemas: [], recursos: [],
            fluxos: [{ id: "teste-fluxo", nome: "Fluxo", premissas: "x".repeat(10_001), atual: { nodes: [], edges: [] }, proposto: null }],
          }],
        }, "dados-v3");
        tx.oncomplete = () => { db.close(); sessionStorage.setItem("[TESTE] preparado", "sim"); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
    });
  });
  await page.goto("/app");
  await expect(page.getByRole("status").filter({ hasText: "textos salvos acima" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("status").filter({ hasText: "textos salvos acima" })).toBeVisible();
  const texto = await page.evaluate(() => new Promise<string>((resolve, reject) => {
    const req = indexedDB.open("ops-blueprint-br", 1);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const leitura = db.transaction("workflow", "readonly").objectStore("workflow").get("dados-v3");
      leitura.onsuccess = () => { resolve(leitura.result.clientes[0].fluxos[0].premissas); db.close(); };
    };
  }));
  expect(texto).toBe("x".repeat(10_001));
});

test("pacote do consultor grande é recusado", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false }));
  });
  await page.goto("/app");
  await page.getByRole("button", { name: "Modelos por área" }).click();
  const dialogo = page.getByRole("dialog", { name: "Modelos por área" });
  await dialogo.getByTestId("arquivo-pacote-consultor").setInputFiles(arquivoGrande, { timeout: 30_000 });
  await expect(dialogo.getByTestId("pacote-status")).toContainText("limite de 20 MB");
});
