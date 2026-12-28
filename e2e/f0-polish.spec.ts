import { expect, test, type Page } from "@playwright/test";

// F0 nota 10: badges de tempo/custo, estado incompleto, ranking, zoom na roda,
// tooltips PT-BR e rótulos SIM/NÃO. Capturas em .smoke/telas-f0/ (fora do git).

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  // F1: navegação e painel vêm recolhidos; este roteiro usa os dois abertos (preferência salva).
  await page.addInitScript(() => localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: true })));
});

const foto = (page: Page, nome: string) =>
  page.screenshot({ path: `.smoke/telas-f0/${nome}.png`, fullPage: true });

/** Escala e deslocamento atuais do viewport do React Flow. */
async function viewport(page: Page) {
  return page.locator(".react-flow__viewport").evaluate((el) => {
    const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
    return { x: m.e, y: m.f, zoom: m.a };
  });
}

async function centroDoPainel(page: Page) {
  const b = (await page.locator(".react-flow__pane").boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, box: b };
}

test("F0: badges, incompleto, ranking, zoom/pan, tooltips e SIM/NÃO", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));

  await page.goto("/app");
  await page.getByRole("button", { name: "Faturamento de convênios", exact: true }).click();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();

  // 1. Badge: tempo + R$/mês visíveis no card, sem abrir o painel.
  const badges = page.locator('[data-testid="badge-custo"]');
  const n = await badges.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    const b = badges.nth(i);
    await expect(b).toHaveAttribute("data-situacao", "completo");
    await expect(b).toContainText(/R\$\s?[\d.,]+\/mês/);
    // Discreto: valor em cinza, sem azul de destaque nem negrito.
    const estilo = await b.locator(":scope > span").first().evaluate((el) => ({ cor: getComputedStyle(el).color, peso: Number(getComputedStyle(el).fontWeight) }));
    expect(estilo.cor).not.toBe("rgb(29, 78, 216)");
    expect(estilo.peso).toBeLessThan(600);
  }
  // Caixa retangular: mais larga que alta.
  const r = (await page.locator(".react-flow__node-etapa").first().boundingBox())!;
  expect(r.width / r.height).toBeGreaterThan(1.6);
  await expect(page.getByTestId("card-tempo").first()).toContainText(/\d+(,\d+)?\s(min|h)/);

  // 3. Ranking visível no painel do fluxo (sem expandir nada), em ordem decrescente, Atual e Proposto.
  const ranking = page.getByTestId("ranking-custo");
  await expect(ranking).toBeVisible();
  const valores = async () =>
    (await ranking.locator("ol li").allInnerTexts()).map((t) => {
      const m = t.match(/R\$\s?([\d.]+,\d{2})/);
      return m ? Number(m[1].replace(/\./g, "").replace(",", ".")) : NaN;
    });
  const atual = await valores();
  expect(atual.length).toBeGreaterThan(1);
  expect([...atual].sort((a, b) => b - a)).toEqual(atual);
  await ranking.getByRole("button", { name: "Proposto", exact: true }).click();
  await expect(ranking.getByRole("button", { name: "Proposto", exact: true })).toHaveAttribute("aria-pressed", "true");
  const proposto = await valores();
  expect([...proposto].sort((a, b) => b - a)).toEqual(proposto);
  expect(proposto).not.toEqual(atual);
  await ranking.getByRole("button", { name: "Atual", exact: true }).click();
  await foto(page, "1-badges-e-ranking");

  // 4. Roda = zoom (não move), Espaço+arrastar e botão do meio = mover; Enquadrar previsível.
  await page.getByRole("button", { name: "Enquadrar fluxo", exact: true }).click();
  await page.waitForTimeout(400);
  const enquadrado = await viewport(page);
  expect(enquadrado.zoom).toBeLessThanOrEqual(1.0001);
  const c = await centroDoPainel(page);
  await page.mouse.move(c.x, c.y);
  await page.mouse.wheel(0, -400);
  await page.waitForTimeout(300);
  const ampliado = await viewport(page);
  expect(ampliado.zoom).toBeGreaterThan(enquadrado.zoom * 1.05);
  await page.mouse.wheel(0, 800);
  await page.waitForTimeout(300);
  expect((await viewport(page)).zoom).toBeLessThan(ampliado.zoom);

  const antesMeio = await viewport(page);
  await page.mouse.move(c.x, c.y + 120);
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(c.x + 120, c.y + 160, { steps: 6 });
  await page.mouse.up({ button: "middle" });
  const depoisMeio = await viewport(page);
  expect(Math.abs(depoisMeio.x - antesMeio.x)).toBeGreaterThan(50);
  expect(depoisMeio.zoom).toBeCloseTo(antesMeio.zoom, 5);

  // Espaço + arrastar começando em cima de um card: move o desenho, não o card.
  const card = page.locator(".react-flow__node-etapa").first();
  const posCard = await card.evaluate((el) => (el as HTMLElement).style.transform);
  const cb = (await card.boundingBox())!;
  const antesEspaco = await viewport(page);
  await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2);
  await page.keyboard.down("Space");
  await page.mouse.down();
  await page.mouse.move(cb.x + cb.width / 2 - 100, cb.y + cb.height / 2 + 40, { steps: 6 });
  await page.mouse.up();
  await page.keyboard.up("Space");
  const depoisEspaco = await viewport(page);
  expect(Math.abs(depoisEspaco.x - antesEspaco.x)).toBeGreaterThan(50);
  expect(await card.evaluate((el) => (el as HTMLElement).style.transform)).toBe(posCard);

  await page.getByRole("button", { name: "Enquadrar fluxo", exact: true }).click();
  await page.waitForTimeout(400);
  const reenquadrado = await viewport(page);
  expect(reenquadrado.zoom).toBeCloseTo(enquadrado.zoom, 3);
  expect(Math.abs(reenquadrado.x - enquadrado.x)).toBeLessThan(2);
  // Tudo cabe na área do canvas após enquadrar.
  const area = (await page.locator(".react-flow__pane").boundingBox())!;
  for (const box of await page.locator(".react-flow__node").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))) {
    expect(box.left).toBeGreaterThanOrEqual(area.x - 1);
    expect(box.right).toBeLessThanOrEqual(area.x + area.width + 1);
    expect(box.top).toBeGreaterThanOrEqual(area.y - 1);
    expect(box.bottom).toBeLessThanOrEqual(area.y + area.height + 1);
  }

  // 2. Estado incompleto: zerar a frequência não deixa o card "grátis".
  await card.click();
  await page.getByLabel("Vezes / mês").fill("0");
  await page.getByLabel("Vezes / mês").blur();
  const badge = card.getByTestId("badge-custo");
  await expect(badge).toHaveAttribute("data-situacao", "incompleto");
  // Na face só o ponto âmbar; o que falta fica no tooltip (o painel mostra o texto).
  await expect(badge.getByRole("img", { name: "Dados de custo pendentes" })).toHaveAttribute("title", /Falta frequência/);
  await expect(badge).not.toContainText("R$");
  await expect(page.getByTestId("custo-atividade-mensal")).toContainText("Falta frequência");
  await foto(page, "2-card-incompleto");
  await page.getByRole("button", { name: "← Painel do fluxo" }).click();
  await expect(page.getByTestId("aviso-incompletas")).toContainText("Total subestimado");
  await expect(page.getByTestId("ranking-custo")).toContainText("Falta frequência");
  await page.keyboard.press("Control+z").catch(() => {});

  // 5. Todo controle só-ícone tem tooltip (title) e nome acessível em PT-BR.
  const semTooltip = await page.locator("button, a").evaluateAll((els) =>
    els
      .filter((el) => (el as HTMLElement).offsetParent !== null && !(el as HTMLElement).innerText.trim())
      .filter((el) => !el.getAttribute("title") || !(el.getAttribute("aria-label") || el.getAttribute("title")))
      .map((el) => el.outerHTML.slice(0, 120)),
  );
  expect(semTooltip).toEqual([]);
  for (const nome of ["Ampliar", "Reduzir", "Enquadrar fluxo"])
    await expect(page.getByRole("button", { name: nome, exact: true })).toHaveAttribute("title", /\S/);

  // 6. Rótulos de decisão: SIM/NÃO em pílula legível.
  await page.getByRole("button", { name: "Modelos por área" }).click();
  await page.getByRole("button", { name: "Criar em novo cliente: Armazém de referência — ciclo completo" }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await page.getByRole("button", { name: "1. Recebimento", exact: true }).click();
  await page.getByRole("button", { name: "Enquadrar fluxo", exact: true }).click();
  await page.waitForTimeout(400);
  // O <title> do handoff também entra em textContent; mede só o rótulo desenhado.
  const textos = await page.locator(".react-flow__edge-text").evaluateAll((els) => els.map((el) => {
    const copia = el.cloneNode(true) as Element;
    copia.querySelectorAll("title").forEach((titulo) => titulo.remove());
    return copia.textContent;
  }));
  expect(textos).toContain("SIM");
  expect(textos).toContain("NÃO");
  expect(textos.some((t) => /^(sim|não|nao|true|false)$/.test(t))).toBe(false);
  await expect(page.locator(".react-flow__edge-textbg").first()).toBeVisible();
  await foto(page, "3-decisao-sim-nao");

  expect(erros).toEqual([]);
});
