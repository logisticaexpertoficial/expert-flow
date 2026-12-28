import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

const CLIENTE = "CD Exemplo";
const FLUXO = "Recebimento e armazenagem";
const DIR = ".smoke/lote-bpmn-cd-exemplo";

test("CD Exemplo é adicional e gera relatório Atual × Proposto em PDF", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false }));
  });
  await page.goto("/app");
  const seletor = page.getByRole("button", { name: /trocar ou gerenciar clientes/ });
  await expect(seletor).toContainText("Clínica Exemplo");
  await expect(seletor).toContainText("1 cliente");
  await page.getByRole("button", { name: "Modelos por área" }).click();
  const dialogo = page.getByRole("dialog", { name: "Modelos por área" });
  const cartao = dialogo.getByTestId("modelo-cd-exemplo");
  await expect(cartao).toContainText("Armazém");
  await expect(cartao.getByRole("button", { name: /Adicionar/ })).toHaveCount(0);
  await cartao.getByRole("button", { name: "Criar em novo cliente: CD Exemplo — Recebimento e armazenagem" }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(dialogo).toBeHidden();
  await expect(seletor).toContainText("2 clientes");
  await seletor.click();
  const menu = page.getByTestId("menu-clientes");
  await expect(menu.getByText("Clínica Exemplo", { exact: true })).toBeVisible();
  await expect(menu.getByText(CLIENTE, { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: FLUXO, exact: true }).click();
  const cenarios = page.getByRole("group", { name: "Cenário e comparação" });
  const atual = cenarios.getByRole("button", { name: "Atual", exact: true });
  const proposto = cenarios.getByRole("button", { name: "Proposto", exact: true });
  const canvas = page.locator(".react-flow");
  await expect(atual).toHaveAttribute("aria-pressed", "true");
  await expect(canvas.locator(".react-flow__node-raia")).toHaveCount(4);
  await expect(canvas.getByTestId(/^titulo-(caixa|distante)$/).filter({ hasText: "Contar volumes manualmente" })).toHaveCount(1);
  await proposto.click();
  await expect(proposto).toHaveAttribute("aria-pressed", "true");
  await expect(canvas.getByTestId(/^titulo-(caixa|distante)$/).filter({ hasText: "Conferência cega por coletor" })).toHaveCount(1);
  await cenarios.getByRole("button", { name: "Atual × Proposto", exact: true }).click();
  await expect(page.getByTestId("comparativo-economia-total")).toContainText("Economia total");
  await expect(page.getByRole("status")).toHaveText("Salvo neste navegador");

  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  const capa = page.getByTestId("capa");
  await expect(capa.getByRole("heading", { name: FLUXO, exact: true })).toBeVisible();
  await expect(capa).toContainText(CLIENTE);
  const quadro = page.getByTestId("quadro-executivo");
  await expect(quadro).toContainText("Atual");
  await expect(quadro).toContainText("Proposto");

  mkdirSync(DIR, { recursive: true });
  const caminho = `${DIR}/relatorio-cd-exemplo.pdf`;
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.pdf({ path: caminho, format: "A4", preferCSSPageSize: true, printBackground: true });
  const texto = execFileSync("pdftotext", ["-layout", caminho, "-"], { encoding: "utf8" }).replace(/\s+/g, " ");
  expect(texto).toContain(CLIENTE);
  expect(texto).toContain("Recebimento e armazenagem");
});
