import { expect, test, type Page } from "@playwright/test";
import type { DadosApp } from "../src/lib/tipos";

function lerClientes(page: Page) {
  return page.evaluate(() => new Promise<DadosApp["clientes"] | undefined>((resolve, reject) => {
    const abrir = indexedDB.open("ops-blueprint-br", 1);
    abrir.onerror = () => reject(abrir.error);
    abrir.onsuccess = () => {
      const db = abrir.result;
      const ler = db.transaction("workflow").objectStore("workflow").get("dados-v3");
      ler.onerror = () => { db.close(); reject(ler.error); };
      ler.onsuccess = () => { db.close(); resolve(ler.result?.clientes); };
    };
  }));
}

test("prévia das 5 frentes permite abrir ou criar outra cópia editável", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Clínica Exemplo", exact: true })).toBeVisible();
  await expect.poll(async () => (await lerClientes(page))?.length).toBe(1);
  const salvo = page.getByRole("status").filter({ hasText: /^Salvo neste navegador$/ });
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await expect(salvo).toBeVisible();
  const antes = await lerClientes(page);
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  const abrirModelos = page.getByRole("button", { name: "Modelos por área" });
  await abrirModelos.click();
  const pacote = page.getByTestId("modelo-pacote-essenciais");
  const ver = pacote.getByRole("button", { name: "Ver exemplo: as 5 frentes" });
  await ver.click();
  const previa = page.getByRole("dialog", { name: "Armazém — Essenciais 80/20" });
  await expect(previa.getByText("Só visualização — nada é salvo")).toBeVisible();
  await expect(previa.getByText("Exemplo", { exact: true })).toBeVisible();
  await expect(previa.getByRole("button", { name: /^Sugestões \(/ })).toHaveCount(0);
  await expect(previa.getByRole("combobox", { name: "Fluxo" }).locator("option")).toHaveCount(5);
  await previa.getByRole("combobox", { name: "Fluxo" }).selectOption({ label: "Expedição" });
  await previa.getByLabel("Cenário").selectOption("proposto");
  await expect(previa.locator(".react-flow__node-etapa").first()).toBeVisible();
  await previa.getByRole("button", { name: "Sair do exemplo" }).click();
  await page.getByRole("button", { name: "Fechar modelos" }).click();
  await expect(salvo).toBeVisible();
  expect(await lerClientes(page)).toEqual(antes);

  // O canvas recalcula medidas ao montar. Aguarda o salvamento antes da próxima comparação.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Clínica Exemplo", exact: true })).toBeVisible();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await expect(salvo).toBeVisible();
  await expect.poll(async () => (await lerClientes(page))?.length).toBe(1);
  const antesDeCancelar = await lerClientes(page);
  await abrirModelos.click();
  await ver.click();

  const confirmar = page.getByRole("dialog", { name: "Definir nome" });
  await previa.getByRole("button", { name: "Criar cópia", exact: true }).click();
  await expect(confirmar.getByRole("textbox", { name: "Nome" })).toHaveValue("Armazém — Essenciais 80/20");
  await confirmar.getByRole("button", { name: "Cancelar" }).click();
  await expect(previa).toBeVisible();
  await expect(salvo).toBeVisible();
  expect(await lerClientes(page)).toEqual(antesDeCancelar);

  await previa.getByRole("button", { name: "Criar cópia", exact: true }).click();
  await confirmar.getByRole("textbox", { name: "Nome" }).fill("Projeto logístico");
  await confirmar.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Projeto logístico", exact: true })).toBeVisible();
  await expect(page.getByTestId("barra-fluxo").getByText("Exemplo", { exact: true })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(/\[(MODELO|TESTE)\]/);
  await expect.poll(async () => (await lerClientes(page))?.find((c) => c.origemModelo === "essenciais")).toMatchObject({
    nome: "Projeto logístico",
  });
  expect((await lerClientes(page))?.find((c) => c.origemModelo === "essenciais")?.exemplo).toBeUndefined();

  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  await expect(page.getByTestId("capa-manchete")).toBeVisible();
  await expect(page.getByText("Exemplo", { exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: /Voltar ao Expert Flow/ }).click();
  await expect(page).toHaveURL(/\/app$/);

  await page.reload();
  await expect(page.getByRole("heading", { name: "Projeto logístico", exact: true })).toBeVisible();
  await abrirModelos.click();
  await expect(pacote.getByRole("button", { name: "Abrir cliente existente: as 5 frentes" })).toBeVisible();
  await ver.click();
  const criarCopia = previa.getByRole("button", { name: "Criar cópia", exact: true });
  const escolha = page.getByRole("dialog", { name: "Criar cópia", exact: true });
  await criarCopia.click();
  await escolha.getByRole("button", { name: "Cancelar" }).click();
  await expect(previa).toBeVisible();
  await criarCopia.click();
  await escolha.getByRole("button", { name: "Criar nova cópia" }).click();
  const campoNome = confirmar.getByRole("textbox", { name: "Nome" });
  await expect(campoNome).toHaveValue("Armazém — Essenciais 80/20");
  await confirmar.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Armazém — Essenciais 80/20", exact: true })).toBeVisible();
  await expect(page.getByTestId("barra-fluxo").getByText("Exemplo", { exact: true })).toHaveCount(0);
  await expect.poll(async () => (await lerClientes(page))?.filter((c) => c.origemModelo === "essenciais").map((c) => c.nome))
    .toEqual(["Projeto logístico", "Armazém — Essenciais 80/20"]);
  const copias = (await lerClientes(page))!.filter((c) => c.origemModelo === "essenciais");
  expect(new Set(copias.map((c) => c.id)).size).toBe(2);
  expect(JSON.stringify(copias)).not.toContain('"exemplo":true');

  await abrirModelos.click();
  await ver.click();
  await criarCopia.click();
  await escolha.getByRole("button", { name: "Criar nova cópia" }).click();
  await expect(campoNome).toHaveValue("Armazém — Essenciais 80/20 (2)");
  await confirmar.getByRole("button", { name: "Cancelar" }).click();
  await criarCopia.click();
  await escolha.getByRole("button", { name: "Abrir cliente existente", exact: true }).click();
  await expect(previa).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Projeto logístico", exact: true })).toBeVisible();
  await expect(page.getByTestId("barra-fluxo").getByText("Exemplo", { exact: true })).toHaveCount(0);
  expect((await lerClientes(page))?.filter((c) => c.origemModelo === "essenciais")).toHaveLength(2);
});

test("prévia do modelo tem os botões de zoom em português e funcionando", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  await page.goto("/app");
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  await page.getByRole("button", { name: "Modelos por área" }).click();
  await page.getByTestId("modelo-pacote-essenciais").getByRole("button", { name: "Ver exemplo: as 5 frentes" }).click();
  const previa = page.getByTestId("previa-fluxo");
  await expect(previa.locator(".react-flow__node-etapa").first()).toBeVisible();

  const botoes = previa.locator(".react-flow__controls button");
  await expect(botoes).toHaveCount(3);
  for (const [i, nome] of ["Ampliar", "Reduzir", "Enquadrar fluxo"].entries()) {
    await expect(botoes.nth(i)).toHaveAccessibleName(nome);
    await expect(botoes.nth(i)).toHaveAttribute("title", nome);
  }

  const zoom = () => previa.locator(".react-flow__viewport").evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
  const inicial = await zoom();
  await previa.getByRole("button", { name: "Ampliar" }).click();
  await expect.poll(zoom).toBeGreaterThan(inicial);
  await previa.getByRole("button", { name: "Enquadrar fluxo" }).click();
  await expect.poll(zoom).toBeCloseTo(inicial, 3);
  await previa.getByRole("button", { name: "Reduzir" }).click();
  await expect.poll(zoom).toBeLessThan(inicial);
});

test("o contador abre a análise no Proposto com o painel recolhido", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  await page.goto("/app");
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  await page.getByRole("button", { name: "Modelos por área" }).click();
  await page.getByRole("button", { name: "Criar em novo cliente: Armazém de referência — ciclo completo" }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await page.getByRole("button", { name: "1. Recebimento", exact: true }).click();
  await page.getByRole("button", { name: "Ocultar navegação" }).click();

  const barra = page.getByTestId("barra-fluxo");
  await barra.getByRole("button", { name: "Proposto", exact: true }).click();
  const analise = page.getByText("Análise e sugestões", { exact: true });
  await expect(analise).toHaveCount(0);
  const contador = barra.getByRole("button", { name: /^Sugestões \([1-9]\d*\)$/ });
  await expect(contador).toBeVisible();
  const rotulo = contador.getByText(/^Sugestões \([1-9]\d*\)$/);
  await expect(rotulo).toBeVisible();
  const quantidade = Number((await rotulo.innerText()).match(/\d+/)?.[0]);
  await contador.click();
  await expect(analise).toBeFocused();

  const aplicar = page.getByRole("button", { name: /^Aplicar sugestão/ });
  await expect(aplicar).toHaveCount(quantidade);
  for (let restantes = quantidade; restantes > 0; restantes--) {
    await expect(aplicar.first()).toBeVisible();
    await aplicar.first().click();
    await expect(aplicar).toHaveCount(restantes - 1);
  }
  await expect(contador).toHaveCount(0);
});
