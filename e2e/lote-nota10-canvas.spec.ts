import { expect, test, type Locator } from "@playwright/test";

async function centro(alvo: Locator) {
  await expect(alvo).toBeInViewport();
  const caixa = (await alvo.boundingBox())!;
  return { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 };
}

test("monta e organiza um fluxo novo pelo canvas", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  const nav = page.getByRole("complementary", { name: "Navegação" });
  await nav.getByRole("button", { name: /trocar ou gerenciar clientes/ }).click();
  await page.getByRole("button", { name: "Novo cliente", exact: true }).click();
  const dialogo = page.getByRole("dialog", { name: "Definir nome" });
  await dialogo.getByRole("textbox").fill("Cliente do canvas");
  await dialogo.getByRole("button", { name: "Confirmar" }).click();
  await nav.getByTitle("Novo fluxo").click();
  await dialogo.getByRole("textbox").fill("Fluxo montado do zero");
  await dialogo.getByRole("button", { name: "Confirmar" }).click();

  const canvas = page.getByTestId("area-desenho");
  const inicio = canvas.locator(".react-flow__node-inicio");
  const fim = canvas.locator(".react-flow__node-fim");
  const atividades = canvas.locator(".react-flow__node-etapa");
  const arestas = canvas.locator(".react-flow__edge");
  const painel = page.getByRole("complementary", { name: "Painel lateral" });
  const paleta = page.getByRole("navigation", { name: "Elementos do fluxograma" });
  const adicionar = paleta.getByRole("button", { name: "Atividade", exact: true });
  const enquadrar = page.getByRole("button", { name: "Enquadrar fluxo" });
  const atividade = (n: number) => atividades.filter({ has: page.getByText(`Atividade ${n}`, { exact: true }) });

  // O fluxo padrão inclui uma atividade de partida. Retira essa atividade para montar as quatro pela paleta.
  await atividades.first().click();
  await page.keyboard.press("Delete");
  await expect(atividades).toHaveCount(0);
  for (let n = 1; n <= 4; n++) {
    await adicionar.click();
    await expect(atividades).toHaveCount(n);
  }
  await enquadrar.click();
  const nomes = ["Início", ...[1, 2, 3, 4].map((n) => `Atividade ${n}`), "Fim"];
  const conexao = (de: number, para: number) => `Conexão de ${nomes[de]} para ${nomes[para]}`;
  const emSerie = () => nomes.slice(1).map((_, i) => conexao(i, i + 1)).sort();
  const sequencia = emSerie();
  const lerArestas = () => arestas.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")).sort());
  await expect.poll(lerArestas).toEqual(sequencia);

  await canvas.focus();
  await page.keyboard.press("Control+z");
  await expect(atividades).toHaveCount(3);
  await expect.poll(lerArestas).toEqual([...sequencia.filter((a) => !a.includes("Atividade 4")), conexao(3, 5)].sort());
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(lerArestas).toEqual(sequencia);

  await enquadrar.click();
  await expect(fim.locator(".react-flow__handle.source")).toHaveCount(0);
  await expect(inicio.locator(".react-flow__handle.target")).toHaveCount(0);
  await fim.click({ trial: true });
  const caixaFim = (await fim.boundingBox())!;
  const a = { x: caixaFim.x + caixaFim.width + 5, y: caixaFim.y + caixaFim.height / 2 };
  const b = await centro(atividade(2).locator(".react-flow__handle.target.react-flow__handle-left"));
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 12 });
  await page.mouse.up();
  await enquadrar.click();
  await expect.poll(lerArestas).toEqual(sequencia);
  const conectar = page.getByRole("button", { name: "Conectar", exact: true });
  await conectar.click();
  await fim.click();
  await expect(canvas.locator(".origem-conexao")).toHaveCount(0);
  await atividade(2).click();
  await expect(atividade(2)).toHaveClass(/origem-conexao/);
  await page.keyboard.press("Escape");

  const nome = page.getByRole("textbox", { name: "Nome da atividade no cartão" });
  await atividade(1).dblclick();
  await expect(nome).toBeFocused();
  await expect(nome).toHaveValue("Atividade 1");
  await expect.poll(() => nome.evaluate((e: HTMLInputElement) => e.value.slice(e.selectionStart!, e.selectionEnd!))).toBe("Atividade 1");
  await nome.fill("Receber");
  await nome.press("Enter");
  const receber = atividades.filter({ has: page.getByText("Receber", { exact: true }) });
  await expect(receber).toBeVisible();
  await atividade(2).dblclick();
  await nome.fill("Cancelar este nome");
  await nome.press("Escape");
  await expect(atividade(2)).toBeVisible();
  await atividade(3).dblclick();
  await nome.fill("   ");
  await nome.press("Enter");
  await expect(atividade(3)).toBeVisible();
  await atividade(4).dblclick();
  await nome.fill("Concluir");
  await nome.press("Control+a");
  await expect.poll(() => nome.evaluate((e: HTMLInputElement) => e.selectionEnd! - e.selectionStart!)).toBe("Concluir".length);
  await expect(canvas.locator(".react-flow__node.selected")).toHaveCount(1);
  await painel.getByRole("textbox", { name: "Nome do elemento" }).focus();
  await expect(atividades.filter({ has: page.getByText("Concluir", { exact: true }) })).toBeVisible();

  await canvas.focus();
  await page.keyboard.press("Control+a");
  await expect(canvas.locator(".react-flow__node.selected")).toHaveCount(6);
  await expect(painel).toBeVisible();
  await expect(nav).toBeVisible();
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("");

  const fase = paleta.getByRole("button", { name: "Desenhar fase", exact: true });
  for (let n = 1; n <= 2; n++) {
    await fase.click();
    await page.getByRole("button", { name: "Criar fase vazia" }).click();
    await expect(canvas.locator(".react-flow__node-raia")).toHaveCount(n);
  }
  await receber.click();
  await painel.getByRole("combobox", { name: "Mover para fase" }).selectOption({ label: "Nova fase" });
  await expect(painel.getByRole("combobox", { name: "Mover para fase" }).locator("option:checked")).toHaveText("Nova fase");
  await atividade(2).click();
  await painel.getByRole("combobox", { name: "Mover para fase" }).selectOption({ label: "Nova fase 2" });
  await expect(painel.getByRole("combobox", { name: "Mover para fase" }).locator("option:checked")).toHaveText("Nova fase 2");
  await enquadrar.click();
  await expect(canvas.getByTestId("fase-vazia")).toHaveCount(0);
  // As mesmas ligações; o nome falado acompanha as atividades renomeadas.
  nomes[1] = "Atividade Receber";
  nomes[4] = "Atividade Concluir";
  await expect.poll(lerArestas).toEqual(emSerie());
});
