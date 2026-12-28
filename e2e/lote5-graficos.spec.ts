import { expect, test, type Page } from "@playwright/test";
import { criarElemento } from "../src/lib/elementos";
import { criarCliente, criarFluxo } from "../src/lib/operacoes";
import { VERSAO_DADOS } from "../src/lib/tipos";

const fluxo = criarFluxo("Separação");
const cliente = criarCliente("Depósito");
cliente.fluxos.push(fluxo);
const fase = criarElemento("raia", { x: 0, y: 0 }, fluxo.atual);
const etapa = criarElemento("etapa", { x: 100, y: 60 }, fluxo.atual);
etapa.raiaId = fase.id;
Object.assign(etapa.data, { label: "Conferir", tempoMinutos: 60, frequenciaMensal: 1, custoHoraManual: 60 });
fluxo.atual.nodes.push(fase, etapa);
fluxo.proposto = structuredClone(fluxo.atual);
fluxo.proposto.nodes[1].data.tempoMinutos = 20;
fluxo.investimentoUnico = 100;

test.beforeEach(async ({ page }) => {
  await page.goto("/compartilhar");
  await page.evaluate(async dados => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:dica-nav:v1", "1");
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("ops-blueprint-br", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("workflow");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const tx = req.result.transaction("workflow", "readwrite");
        tx.objectStore("workflow").put(dados, "dados-v3");
        tx.oncomplete = () => { req.result.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
    });
  }, { versao: VERSAO_DADOS, clientes: [cliente] });
});

const comparacao = [
  [/^Ponte Atual/, /Atual · R\$ 60,00.*economia de R\$ 40,00.*Proposto · R\$ 20,00/],
  [/^Economia por atividade/, /Conferir · economia de R\$ 40,00/],
  [/^Retorno do investimento/, /2,5 meses/],
  [/^Custo direto mensal por fase/, /Atual · R\$ 60,00.*Proposto · R\$ 20,00/],
];
const composicao = [/^Composição do custo/, /Pessoas R\$ 60,00.*Pessoas R\$ 20,00/];

async function verificar(page: Page, lista: RegExp[][]) {
  for (const [name, valores] of lista) {
    const g = page.getByRole("img", { name });
    await expect(g).toBeVisible();
    expect((await g.getAttribute("aria-label"))?.replaceAll("\u00a0", " ")).toMatch(valores);
    await expect(g.locator("svg title").first()).not.toHaveText("");
    expect(await g.evaluate(el => el.scrollWidth <= el.clientWidth && getComputedStyle(el).breakInside === "avoid")).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

test("Comparativo e Visão do cliente em tela estreita", async ({ page }) => {
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
  await page.getByRole("button", { name: "Atual × Proposto" }).click();
  await expect(page.getByRole("table", { name: "Comparativo por atividade" })).toContainText("R$ 40,00");
  await page.setViewportSize({ width: 390, height: 844 });
  await verificar(page, comparacao);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByTitle("Visão do cliente").first().click();
  await expect(page.getByTestId("vc-atual")).toContainText("R$ 60,00");
  await page.setViewportSize({ width: 390, height: 844 });
  await verificar(page, [composicao]);
  const visao = page.getByTestId("visao-cliente");
  expect(await visao.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});

test("relatório, impressão e versão operacional", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", e => erros.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/relatorio?cliente=" + cliente.id + "&fluxo=" + fluxo.id);
  await expect(page.getByTestId("quadro-executivo")).toContainText("R$ 60,00");
  await verificar(page, [...comparacao, composicao]);
  await page.setViewportSize({ width: 900, height: 1100 });
  await page.emulateMedia({ media: "print" });
  await verificar(page, [...comparacao, composicao]);
  await page.emulateMedia({ media: "screen" });
  await page.getByTestId("modelo-operacional").click();
  await expect(page.locator("article figure[role=img]")).toHaveCount(0);
  await expect(page.locator("article")).not.toContainText(/R\$\s*\d/);
  expect(erros).toEqual([]);
});
