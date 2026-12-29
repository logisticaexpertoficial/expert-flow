import { expect, test, type Page } from "@playwright/test";
import { criarElemento } from "../src/lib/elementos";
import { criarCliente, criarFluxo } from "../src/lib/operacoes";
import { VERSAO_DADOS, type Cliente } from "../src/lib/tipos";

test.use({ viewport: { width: 1366, height: 768 } });

async function abrirDados(page: Page, cliente: Cliente) {
  await page.goto("/compartilhar");
  await page.evaluate(async (dados) => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:dica-nav:v1", "1");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: false, painel: false }));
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
  await page.goto("/app");
}

test("classifica uma atividade no painel, atualiza o ícone e desfaz a escolha", async ({ page }) => {
  const cliente = criarCliente("Tipo da atividade");
  const fluxo = criarFluxo("BPMN");
  const no = criarElemento("etapa", { x: 0, y: 0 }, fluxo.atual);
  fluxo.atual.nodes.push(no);
  cliente.fluxos.push(fluxo);

  await abrirDados(page, cliente);

  const card = page.getByTestId(`rf__node-${no.id}`);
  const sugerido = card.getByRole("img", { name: "Tipo: Manual (sugerido)", exact: true });
  await expect(sugerido).toBeVisible();
  await card.click();
  const seletor = page.getByRole("combobox", { name: "Tipo da atividade" });
  await expect(seletor.locator("option:checked")).toHaveText("Manual (sugerido)");

  await seletor.selectOption("envio");
  const envio = card.getByRole("img", { name: "Tipo: Envio / passagem", exact: true });
  await expect(envio).toBeVisible();

  await seletor.blur();
  await page.keyboard.press("Control+z");
  await expect(sugerido).toBeVisible();
  await expect(seletor).toHaveValue("");

  await seletor.selectOption("manual");
  await expect(card.getByRole("img", { name: "Tipo: Manual", exact: true })).toBeVisible();
  await seletor.selectOption("");
  await expect(sugerido).toBeVisible();
});

test("atividade nova fica pendente e o tipo escolhido permanece no desenho, na tabela e no relatório", async ({ page }) => {
  const cliente = criarCliente("Cliente com custo informado");
  cliente.cargos.push({ id: "analista", nome: "Analista", custoHora: 60 });
  const fluxo = criarFluxo("Conferência");
  const existente = criarElemento("etapa", { x: 0, y: 0 }, fluxo.atual);
  Object.assign(existente.data, { tempoMinutos: 60, frequenciaMensal: 2, cargoId: "analista" });
  fluxo.atual.nodes.push(existente);
  cliente.fluxos.push(fluxo);
  await abrirDados(page, cliente);

  const total = page.getByTestId("consolidado-total");
  await expect(total).toContainText("120");
  const valorAntes = await total.innerText();
  await page.getByRole("navigation", { name: "Elementos do fluxograma" })
    .getByRole("button", { name: "Atividade", exact: true }).click();
  const card = page.locator(".react-flow__node-etapa").filter({ hasText: "Atividade 2" });
  await expect(card.getByText("Sem dados", { exact: true })).toBeVisible();

  const painel = page.getByRole("complementary", { name: "Painel lateral" });
  const seletor = painel.getByRole("combobox", { name: "Tipo da atividade" });
  await expect(painel.getByRole("textbox", { name: "Tempo (min)", exact: true })).toHaveValue("");
  await expect(painel.getByRole("textbox", { name: "Vezes / mês" })).toHaveValue("");
  await expect(painel.getByTestId("custo-atividade-mensal")).toHaveText("Sem dados de custo");

  const rotulo = "Regra / verificação";
  await seletor.selectOption({ label: rotulo });
  await expect(seletor).toHaveValue("decisao");
  await expect(card.getByText(rotulo, { exact: true })).toBeVisible();
  await expect(page.getByRole("status", { name: /^Salvo neste navegador/ })).toBeVisible();
  await painel.getByRole("button", { name: "Fechar painel" }).click();
  await expect(total).toHaveText(valorAntes);
  await expect(total).toHaveAttribute("data-estado", "parcial");
  await page.getByRole("button", { name: /Processo consolidado/ }).click();
  await expect(page.getByTestId("consolidado-completude")).toContainText("1 de 2");
  await page.reload();
  await card.click();
  await expect(seletor.locator("option:checked")).toHaveText(rotulo);
  await expect(card.getByText(rotulo, { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Tabela", exact: true }).click();
  const linha = page.getByRole("row").filter({ has: page.getByRole("cell", { name: "Atividade 2", exact: true }) });
  await expect(linha.getByRole("cell", { name: rotulo, exact: true })).toBeVisible();
  await expect(linha).toContainText("Sem dados de custo");

  await page.goto(`/relatorio?cliente=${cliente.id}&fluxo=${fluxo.id}`);
  const custos = page.getByRole("table", { name: "Custo por atividade" });
  await expect(custos.getByRole("cell", { name: rotulo, exact: true })).toBeVisible();
  const tipos = page.getByRole("region", { name: "Tipos de atividade" });
  await expect(tipos).toContainText("1 Manual · 1 Regra / verificação");
  await page.emulateMedia({ media: "print" });
  await expect(custos.getByRole("cell", { name: rotulo, exact: true })).toBeVisible();
  await expect(tipos).toBeVisible();
});
