import { expect, test, type Page } from "@playwright/test";

// v0.9.0 — números no padrão brasileiro, retrabalho no rascunho, novas só no Atual, desfazer visível e entrega.
// Capturas em .smoke/v090/ (fora do git).
const foto = (page: Page, nome: string, fullPage = false) => page.screenshot({ path: `.smoke/v090/${nome}.png`, fullPage });

async function abrir(page: Page, largura = 1440, altura = 900) {
  await page.setViewportSize({ width: largura, height: altura });
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  await page.goto("/app");
  if ((page.viewportSize()?.width ?? 0) <= 640) await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(300);
}

const TEXTO = `Expedição
1. Separar pedido no WMS (8 min, 1.000x/mês)
2. Conferir volumes [Conferente] (5 min)
3. Se houver divergência, avisar o comprador (10 min, 40x/mês)
4. Senão, emitir a nota fiscal (3 min)
5. Se peso errado, volta ao passo 2
6. Carregar caminhão [Conferente] (20 min)`;

async function gerarRascunho(page: Page) {
  await page.getByRole("button", { name: "Rascunho a partir de texto", exact: true }).click();
  await page.getByLabel("Processo em texto").fill(TEXTO);
  await expect(page.getByTestId("previa-rascunho")).toContainText("volta ao passo 2");
  await foto(page, "rascunho-previa");
  await page.getByRole("button", { name: "Gerar rascunho" }).click();
  if ((page.viewportSize()?.width ?? 0) <= 640) await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await expect(page.locator(".react-flow__node-etapa").filter({ hasText: "Separar pedido" })).toBeVisible();
  await page.waitForTimeout(400);
}

test("tabela: '1.000' vale mil; valor inválido explica o motivo e não muda a conta", async ({ page }) => {
  await abrir(page);
  await page.getByRole("button", { name: "Tabela" }).click();
  const campo = page.getByRole("textbox", { name: "Vezes/mês de Conferir guias" });
  const linha = page.getByRole("row").filter({ has: campo });
  await campo.fill("1.000");
  await campo.blur();
  await expect(campo).toHaveValue("1.000");
  await expect(linha).toContainText("20.000,00"); // 15 min × 1.000 × R$ 80/h
  for (const [ruim, motivo] of [["-50", "negativo"], ["abc", "só números"], ["999999999999", "O máximo é 1.000.000"]]) {
    await campo.fill(ruim);
    await expect(page.getByTestId("erro-campo-numero")).toContainText(motivo);
    await expect(linha).toContainText("20.000,00");
    const balao = (await page.getByTestId("erro-campo-numero").boundingBox())!;
    expect(balao.x + balao.width).toBeLessThanOrEqual(1440);
    if (ruim === "abc") await foto(page, "tabela-erro");
    await campo.blur();
    // Teste de 23/12: o texto digitado fica (marcado), e a conta segue com o último valor válido.
    await expect(campo).toHaveValue(ruim);
    await expect(campo).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByTestId("erro-campo-numero")).toContainText("Não entrou na conta: continua valendo 1.000");
    await expect(linha).toContainText("20.000,00");
  }
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Vezes/mês de Conferir guias" })).toHaveValue("1.000");
});

test("gente: '1.200' no custo/hora é R$ 1.200", async ({ page }) => {
  await abrir(page);
  await page.getByRole("button", { name: /^Gente \(/ }).click();
  const campo = page.getByLabel("Custo/hora (R$)").nth(1);
  await campo.fill("1.200");
  await campo.blur();
  await expect(campo).toHaveValue("1.200,00");
  await campo.fill("x");
  // O "R$" fica desenhado por cima do campo (não escondido atrás dele).
  const naFrente = await campo.evaluate((i) => {
    const rs = [...i.closest("li")!.querySelectorAll("span")].find((s) => s.textContent === "R$")!;
    return Number(getComputedStyle(rs).zIndex) > 0;
  });
  expect(naFrente).toBe(true);
  await foto(page, "gente-erro");
  await campo.blur();
  await page.getByRole("button", { name: "Fechar cadastro" }).click();
  await page.getByRole("button", { name: /Processo consolidado/ }).click();
  await expect(page.getByTestId("consolidado-gente")).toContainText("186.933,33"); // 153,33 h × 1.200 + demais cargos
});

test("rascunho: retrabalho sem caixa falsa; relatório avisa o que falta antes de entregar", async ({ page }) => {
  await abrir(page);
  await gerarRascunho(page);
  await expect(page.locator(".react-flow__node").filter({ hasText: "Voltar ao passo" })).toHaveCount(0);
  await foto(page, "rascunho-desenho");
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  const quadro = page.getByTestId("pendencias-entrega");
  await expect(quadro).toContainText("[RASCUNHO]");
  await expect(quadro).toContainText("custo incompleto");
  await expect(page.getByTestId("capa-manchete")).toContainText("Sem dados de custo");
  await foto(page, "relatorio", true);
  await expect(page.getByTestId("detalhe-desenho").getByRole("img").first()).toBeVisible();
  await page.evaluate(() => { window.print = () => { document.title = "impresso"; }; });
  await page.getByRole("button", { name: "Imprimir / Salvar PDF" }).click();
  await expect(page.getByRole("dialog")).toContainText("Imprimir mesmo assim?");
  await page.getByRole("button", { name: "Cancelar" }).click();
  expect(await page.title()).not.toBe("impresso");
  await quadro.getByRole("button", { name: "Tirar do nome" }).click();
  await expect(quadro).not.toContainText("[RASCUNHO]");
  await expect(page.getByTestId("capa")).toContainText("(parcial)");
  await page.getByRole("button", { name: "Imprimir / Salvar PDF" }).click();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect.poll(() => page.title()).toBe("impresso");
  // Tabela de custos sem corte na tela.
  const corte = await page.getByRole("table", { name: "Custo por atividade" }).evaluate((t) => t.scrollWidth - t.parentElement!.parentElement!.clientWidth);
  expect(corte).toBeLessThanOrEqual(1);
  await page.pdf({ path: ".smoke/v090/relatorio.pdf", preferCSSPageSize: true, printBackground: true });
});

test("atividade nova no Atual: o comparativo pergunta e incluir zera a economia falsa", async ({ page }) => {
  await abrir(page);
  await page.getByRole("navigation", { name: "Elementos do fluxograma" }).getByRole("button", { name: "Atividade", exact: true }).click();
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "Atual × Proposto" }).click();
  const aviso = page.getByTestId("aviso-novas-no-atual");
  await expect(aviso).toContainText("1 atividade foi criada no Atual depois do Proposto");
  await foto(page, "novas-no-atual");
  await page.waitForTimeout(500);
  await foto(page, "comparativo");
  await aviso.getByRole("button", { name: "Incluir no Proposto" }).click();
  await expect(aviso).toHaveCount(0);
  await expect(page.getByRole("row", { name: /Atividade 5/ })).toContainText("Sem mudança");
});

test("excluir decisão usa o nome certo; Desfazer aparece no aviso e nos controles", async ({ page }) => {
  await abrir(page);
  await gerarRascunho(page);
  const decisao = page.locator(".react-flow__node-decisao").first();
  await decisao.click();
  await page.getByRole("button", { name: "Excluir elemento" }).click();
  await expect(page.getByRole("dialog")).toContainText("Excluir a decisão");
  await page.getByRole("dialog").getByRole("button", { name: "Excluir" }).click();
  await expect(page.locator(".react-flow__node-decisao")).toHaveCount(1);
  await expect(page.getByTestId("aviso-desfazer")).toContainText("excluída");
  await page.getByRole("button", { name: "Desfazer", exact: true }).first().click();
  await expect(page.locator(".react-flow__node-decisao")).toHaveCount(2);
  // Tecla Delete: o aviso traz o elemento e as ligações de volta num passo só.
  const ligacoes = await page.locator(".react-flow__edge").count();
  await page.locator(".react-flow__node-decisao").first().click();
  await page.keyboard.press("Delete");
  await expect(page.getByTestId("aviso-desfazer")).toContainText("1 elemento excluído");
  await page.getByTestId("aviso-desfazer").getByRole("button", { name: "Desfazer" }).click();
  await expect(page.locator(".react-flow__edge")).toHaveCount(ligacoes);
});

test("nome gigante não estoura a confirmação; enquadrar deixa o fluxo livre com a navegação aberta", async ({ page }) => {
  await abrir(page);
  await page.locator(".react-flow__node-etapa").first().click();
  await page.getByLabel("Nome do elemento").fill("X".repeat(300));
  await expect(page.getByLabel("Nome do elemento")).toHaveValue("X".repeat(120));
  await page.getByTitle("Mais ações da atividade").click();
  await page.getByRole("menuitem").first().click();
  const dialogo = page.getByRole("dialog");
  expect(await dialogo.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
  await foto(page, "nome-longo");
  await page.getByRole("button", { name: "Cancelar" }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Fechar painel" }).click();
  await gerarRascunho(page);
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  await page.getByRole("button", { name: "Enquadrar fluxo" }).click();
  await page.waitForTimeout(500);
  await foto(page, "enquadrar-nav");
  const cobertos = await page.evaluate(() => {
    const caixa = (e: Element) => e.getBoundingClientRect();
    const paineis = [...document.querySelectorAll(".react-flow__panel.top.left, [data-testid=consolidado-fluxo]")].map(caixa);
    return [...document.querySelectorAll(".react-flow__node")].map(caixa)
      .filter((n) => paineis.some((q) => n.left < q.right && q.left < n.right && n.top < q.bottom && q.top < n.bottom)).length;
  });
  expect(cobertos).toBe(0);
});

for (const [largura, altura] of [[390, 844], [500, 900]]) {
  test(`celular ${largura}px: cartão recolhido, desfazer visível e nada fora da tela`, async ({ page }) => {
    await abrir(page, largura, altura);
    await expect(page.getByTestId("consolidado-fluxo")).toHaveAttribute("data-aberto", "nao");
    await expect(page.getByRole("button", { name: "Desfazer", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largura);
    await foto(page, `celular-${largura}`);
    await page.getByRole("button", { name: "Mais elementos" }).click();
    await gerarRascunho(page);
    await foto(page, `celular-${largura}-rascunho`);
    await page.getByTestId("consolidado-fluxo").getByRole("button").first().click();
    await foto(page, `celular-${largura}-cartao`);
  });
}
