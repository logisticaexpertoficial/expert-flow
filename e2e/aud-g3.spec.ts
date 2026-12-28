import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false }));
  });
});

test("aud-03: padrão neutro, predefinição opcional e marca persistida na navegação", async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByRole("complementary", { name: "Navegação" }).getByTestId("marca-neutra")).toBeVisible();
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  await expect(page.getByTestId("capa-cabecalho-marca").getByTestId("marca-neutra")).toBeVisible();
  const editor = page.getByTestId("editor-marca");
  await editor.locator("summary").click();
  await editor.getByLabel("Empresa", { exact: true }).fill("[TESTE] Consultoria");
  await editor.getByRole("button", { name: "Usar marca LE" }).click();
  await expect(editor.getByAltText("Logo da sua marca")).toBeVisible();
  await editor.getByRole("button", { name: "Salvar marca" }).click();
  await expect(editor.getByRole("status")).toContainText("Marca salva");
  await expect(page.getByTestId("capa-marca-topo")).toContainText("[TESTE] Consultoria");
  await expect(page.getByTestId("capa-marca-topo").locator("img")).toBeVisible();
  await page.goto("/app");
  const nav = page.getByRole("complementary", { name: "Navegação" });
  await expect(nav.getByTestId("marca-consultor")).toContainText("[TESTE] Consultoria");
  await expect(nav.getByTestId("marca-neutra")).toHaveCount(0);
});

test("aud-10: backup de app mais novo avisa e continua importável", async ({ page }) => {
  await page.goto("/app");
  const backup = JSON.parse(readFileSync("tests/fixtures/backup-v02.json", "utf8"));
  backup.appVersao = "99.0.0";
  backup.clientes[0].nome = "[TESTE] Importação futura";
  await page.getByLabel("Arquivo de backup", { exact: true }).setInputFiles({ name: "teste.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  const dialogo = page.getByRole("dialog");
  await expect(dialogo).toContainText("versão mais nova (99.0.0)");
  await dialogo.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(dialogo).toContainText("cliente importado");
  await dialogo.getByRole("button", { name: "Confirmar", exact: true }).click();
  await page.getByRole("button", { name: /trocar ou gerenciar clientes/ }).click();
  await expect(page.getByTestId("menu-clientes")).toContainText("Importação futura");
});
