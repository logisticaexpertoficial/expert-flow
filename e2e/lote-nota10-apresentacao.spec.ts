import { expect, test, type Locator } from "@playwright/test";

async function conferirDecomposicao(linha: Locator) {
  await expect(linha).toContainText(/Economia em pessoas R\$.* − Custos adicionados \(sistemas\/equipamentos\) R\$.* = Economia total R\$/);
  const valores = await linha.locator("strong").allTextContents();
  const [pessoas, sistemasRecursos, total] = valores.map((valor) => Number(valor.replace(/[^\d]/g, "")));
  expect(sistemasRecursos).toBeGreaterThan(0);
  expect(pessoas - sistemasRecursos).toBe(total);
}

test("armazém abre no Atual, exibe nomes completos e lembra o comparativo por fluxo", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false }));
  });
  await page.goto("/app");
  const modelos = page.getByRole("button", { name: "Modelos por área" });
  await modelos.click();

  const ver = page.getByRole("button", { name: "Ver exemplo: Armazém de referência — ciclo completo" });
  await ver.click();
  const previa = page.getByRole("dialog", { name: "Armazém de referência — ciclo completo" });
  await previa.getByRole("combobox", { name: "Fluxo" }).selectOption({ label: "1. Recebimento" });
  const cenario = previa.getByLabel("Cenário");
  await expect(cenario).toHaveValue("atual");
  const nome = "Agendar e posicionar veículo na doca";
  const seletorTitulo = '[data-lod="distante"] [data-testid="titulo-distante"], [data-lod="completo"] [data-testid="titulo-caixa"]';
  const titulo = previa.locator(seletorTitulo).and(previa.locator(`[title^="${nome}"]`));
  await expect(titulo).toBeVisible();
  expect(await titulo.innerText()).toMatch(/^Agendar e posicionar(?: veículo(?: na)?)?\s*…$|^Agendar e posicionar veículo na doca$/);
  await expect(titulo).toHaveAttribute("title", new RegExp(nome));
  await cenario.selectOption("comparativo");
  await conferirDecomposicao(previa.getByTestId("decomposicao-economia"));
  await previa.getByRole("button", { name: "Sair do exemplo" }).click();
  await ver.click();
  await previa.getByRole("combobox", { name: "Fluxo" }).selectOption({ label: "1. Recebimento" });
  await expect(cenario).toHaveValue("comparativo");

  await previa.getByRole("button", { name: "Criar cópia", exact: true }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  const cenarios = page.getByRole("group", { name: "Cenário e comparação" });
  const atual = cenarios.getByRole("button", { name: "Atual", exact: true });
  const comparativo = cenarios.getByRole("button", { name: "Atual × Proposto", exact: true });
  await expect(atual).toHaveAttribute("aria-pressed", "true");
  const recebimento = page.getByRole("button", { name: "1. Recebimento", exact: true });
  await recebimento.click();
  await expect(atual).toHaveAttribute("aria-pressed", "true");
  const ativo = page.locator(seletorTitulo).and(page.locator(`[title^="${nome}"]`));
  await expect(ativo).toBeVisible();
  await expect(ativo).toHaveText(nome);
  await expect(ativo).toHaveAttribute("title", new RegExp(nome));
  expect(await ativo.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);

  await comparativo.click();
  await conferirDecomposicao(page.getByTestId("decomposicao-economia"));
  await page.getByRole("button", { name: "4. Separação de pedidos", exact: true }).click();
  await expect(atual).toHaveAttribute("aria-pressed", "true");
  await recebimento.click();
  await expect(comparativo).toHaveAttribute("aria-pressed", "true");
  await conferirDecomposicao(page.getByTestId("decomposicao-economia"));
  await page.reload();
  await expect(comparativo).toHaveAttribute("aria-pressed", "true");
});
