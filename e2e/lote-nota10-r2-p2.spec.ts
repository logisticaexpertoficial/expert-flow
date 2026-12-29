import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false }));
  });
  await page.goto("/app");
  await page.getByRole("button", { name: "Faturamento de convênios", exact: true }).click();
});

async function desenharFase(page: Page) {
  await page.getByRole("button", { name: "Desenhar fase", exact: true }).click();
  const camada = page.getByTestId("camada-desenhar-raia");
  await expect(camada).toBeVisible();
  const caixa = (await camada.boundingBox())!;
  await page.mouse.move(caixa.x + 190, caixa.y + 200);
  await page.mouse.down();
  await page.mouse.move(caixa.x + 510, caixa.y + 400, { steps: 10 });
  await page.mouse.up();
  await expect(camada).toHaveCount(0);
  return page.getByTestId("nome-raia").first();
}

test("duplo clique no título da fase permite salvar e cancelar a edição", async ({ page }) => {
  const titulo = await desenharFase(page);
  const campo = page.getByRole("textbox", { name: "Nome da fase no desenho" });

  await titulo.dblclick();
  await expect(campo).toBeFocused();
  expect(await campo.evaluate((el: HTMLInputElement) =>
    el.selectionStart === 0 && el.selectionEnd === el.value.length,
  )).toBe(true);
  await campo.fill("  Armazenagem e conferência de documentos  ");
  await campo.press("Enter");
  await expect(titulo).toHaveText("Armazenagem e conferência de documentos");

  await titulo.dblclick();
  await campo.fill("Nome descartado");
  await campo.press("Escape");
  await expect(titulo).toHaveText("Armazenagem e conferência de documentos");

  await titulo.dblclick();
  await campo.fill("   ");
  await campo.blur();
  await expect(titulo).toHaveText("Armazenagem e conferência de documentos");

  await titulo.dblclick();
  await campo.fill("Conferência de documentos");
  await campo.blur();
  await expect(titulo).toHaveText("Conferência de documentos");

  const fase = titulo.locator("xpath=ancestor::div[contains(@class, 'react-flow__node-raia')]");
  const posicao = () => fase.evaluate((el: HTMLElement) => el.style.transform);
  const antes = await posicao();
  const caixa = (await titulo.boundingBox())!;
  const x = caixa.x + caixa.width / 2;
  const y = caixa.y + caixa.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 50, y + 20, { steps: 8 });
  await page.mouse.up();
  await expect.poll(posicao).not.toBe(antes);
  await expect(campo).toHaveCount(0);
});

test("enquadramento mantém fases legíveis e títulos dos cards uniformes", async ({ page }) => {
  const cards = page.locator(".react-flow__node-etapa");
  const cardLongo = cards.first();
  const nomeAtividade = "Inspecionar quantidade dos documentos e tratar exceção antes de liberar o faturamento";
  await cardLongo.locator('[data-testid="titulo-caixa"]:visible, [data-testid="titulo-distante"]:visible').dblclick();
  const nomeNoCard = page.getByRole("textbox", { name: "Nome da atividade no cartão" });
  await nomeNoCard.fill(nomeAtividade);
  await nomeNoCard.press("Enter");

  const titulo = await desenharFase(page);
  const nome = "Armazenagem e conferência de documentos recebidos";
  await titulo.dblclick();
  const campo = page.getByRole("textbox", { name: "Nome da fase no desenho" });
  await campo.fill(nome);
  await campo.press("Enter");
  await expect(titulo).toHaveText(nome);

  await page.setViewportSize({ width: 1100, height: 800 });
  await page.getByRole("button", { name: "Enquadrar fluxo" }).click();
  const titulosFases = page.getByTestId("nome-raia");
  await expect(titulosFases.first().locator("xpath=ancestor::*[@data-lod][1]")).toHaveAttribute("data-lod", "distante");
  const fases = await titulosFases.evaluateAll((titulos) => titulos.map((titulo) => {
    const estilo = getComputedStyle(titulo);
    const viewport = titulo.closest(".react-flow__viewport")!;
    const escala = new DOMMatrixReadOnly(getComputedStyle(viewport).transform).a;
    return {
      fonte: parseFloat(estilo.fontSize) * escala,
      quebra: estilo.wordBreak,
      wrap: estilo.overflowWrap,
      hifens: estilo.hyphens,
      linhas: Math.round(titulo.clientHeight / parseFloat(estilo.lineHeight)),
      cabe: titulo.scrollWidth <= titulo.clientWidth + 1,
      tooltip: titulo.getAttribute("title"),
      nome: titulo.textContent,
    };
  }));
  for (const fase of fases) {
    expect(fase.fonte).toBeGreaterThanOrEqual(11);
    expect(fase).toMatchObject({ quebra: "normal", wrap: "normal", hifens: "none", cabe: true });
    expect(fase.linhas).toBeLessThanOrEqual(2);
    const prefixo = fase.nome?.replace(/…$/, "").trimEnd() ?? "";
    expect(fase.tooltip?.startsWith(prefixo)).toBe(true);
  }

  const titulos = cards.getByTestId("titulo-distante");
  expect(await cards.count()).toBeGreaterThan(1);
  await expect(titulos).toHaveCount(await cards.count());
  const fontes = await titulos.evaluateAll((els) => els.map((el) => getComputedStyle(el).fontSize));
  expect(new Set(fontes).size).toBe(1);
  const longo = cardLongo.getByTestId("titulo-distante");
  await expect(longo).toHaveAttribute("title", nomeAtividade);
  const linhas = await longo.evaluate((el) => {
    const alturaLinha = parseFloat(getComputedStyle(el).lineHeight);
    return { visiveis: Math.round(el.clientHeight / alturaLinha), cortado: el.scrollHeight > el.clientHeight + 1 };
  });
  await expect(longo).toHaveText(/…$/);
  expect(linhas).toEqual({ visiveis: 3, cortado: false });
});

test("selecionar ligação de passagem destaca o traço e mantém o ícone", async ({ page }) => {
  const aresta = page.getByTestId("rf__edge-e-receber-conferir");
  const traco = aresta.locator(".react-flow__edge-path");
  const icone = page.getByRole("img", { name: /^⇄ — Passagem: Recepcionista → Analista de faturamento$/ });
  await expect(traco).toHaveCSS("stroke", "rgb(120, 102, 87)");
  await aresta.dispatchEvent("click");
  await expect(traco).toHaveCSS("stroke", "rgb(37, 99, 235)");
  await expect(icone).toBeVisible();
});
