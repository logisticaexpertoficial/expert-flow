import { expect, test } from "@playwright/test";

// Fase 11 — UX-15, 17, 21, 22, 23, 24 e 26 (P1/P2 restantes).
const painel = (page: import("@playwright/test").Page) => page.getByTestId("painel-cadastro");
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("opsbp:dica-nav:v1", "1"); } catch {} });
});
async function abrir(page: import("@playwright/test").Page, w = 1366, h = 768) {
  await page.setViewportSize({ width: w, height: h });
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
}

test("UX-22: não há menu ⋯ do cenário; Excluir proposto fica na barra de status, confirma e desfaz", async ({ page }) => {
  await abrir(page);
  await expect(page.getByTestId("menu-cenario")).toHaveCount(0);
  await expect(page.getByTestId("excluir-proposto")).toHaveCount(0); // só aparece no Proposto
  await page.getByRole("button", { name: "Proposto", exact: true }).click();
  const excluir = page.getByTestId("barra-status").getByTestId("excluir-proposto");
  await expect(excluir).toBeVisible();
  await excluir.click();
  const dlg = page.getByRole("dialog");
  await expect(dlg).toContainText("Excluir o cenário Proposto");
  await dlg.getByRole("button", { name: /Cancelar|Não/ }).click();
  await expect(page.getByRole("button", { name: "Proposto", exact: true })).toBeVisible();
  await excluir.click();
  await page.getByRole("dialog").getByRole("button", { name: /Excluir|Confirmar|Sim/ }).last().click();
  await expect(page.getByRole("button", { name: "Proposto", exact: true })).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(page.getByRole("button", { name: "Proposto", exact: true })).toBeVisible();
});

test("UX-21: Gente mostra o custo/hora uma só vez, num campo com R$ e /h", async ({ page }) => {
  await abrir(page);
  await page.getByTestId("topo-gente").click();
  const lista = painel(page).getByRole("list", { name: "Cargos do cliente" });
  await expect(lista).toBeVisible();
  const primeiro = lista.getByRole("listitem").first();
  await expect(primeiro.getByLabel("Custo/hora (R$)")).toBeVisible();
  await expect(primeiro).not.toContainText(/R\$\s?\d+,\d{2}\/h/); // o valor por extenso não é mais repetido fora do campo
  await expect(primeiro.getByText("R$", { exact: true })).toBeVisible();
  await expect(primeiro.getByText("/h", { exact: true })).toBeVisible();
});

test("UX-24: recurso novo pede só o R$/hora; o modo mensal ÷ horas é o avançado", async ({ page }) => {
  await abrir(page, 1440, 900);
  await page.getByTestId("topo-recursos").click();
  await painel(page).getByRole("button", { name: "Adicionar equipamento" }).first().click();
  const novo = painel(page).getByTestId("item-recurso").last();
  await expect(novo.getByRole("radio", { name: "R$ por hora" })).toHaveAttribute("aria-checked", "true");
  await expect(novo.getByRole("radio", { name: /Avançado: mensal ÷ horas/ })).toHaveAttribute("aria-checked", "false");
});

test("UX-23: diagnóstico em 3 achados; o atalho seleciona o elemento; o resto fica em Mais detalhes", async ({ page }) => {
  await abrir(page, 1440, 900);
  await page.getByRole("button", { name: /Processo consolidado/ }).click();
  const diag = page.getByTestId("consolidado-diagnostico");
  await diag.locator("summary").first().click();
  const achados = page.getByTestId("diag-achados");
  await expect(achados.getByRole("listitem")).toHaveCount(3);
  await expect(page.getByTestId("diag-detalhes")).not.toHaveAttribute("open", "");
  await expect(page.getByTestId("diag-por-cargo")).toBeHidden();
  await page.getByTestId("diag-detalhes").locator("summary").click();
  await expect(page.getByTestId("diag-por-cargo")).toBeVisible();
  const alvo = page.getByTestId("diag-mais-cara").getByRole("button");
  await alvo.click();
  // Selecionar a atividade abre o painel dela.
  await expect(page.getByRole("complementary", { name: "Painel lateral" })).toContainText("Custo direto da atividade");
});

test("UX-26: no celular o fluxo abre no começo, legível, e avisa que continua", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { localStorage.setItem("opsbp:dica-nav:v1", "1"); } catch {} });
  await page.goto("/app");
  await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
  await expect(page.getByTestId("aviso-continuidade")).toBeVisible();
  const medida = () => page.evaluate(() => {
    const cards = [...document.querySelectorAll<HTMLElement>(".react-flow__node:not(.react-flow__node-raia)")];
    const r = cards.map((e) => e.getBoundingClientRect());
    return {
      min: Math.min(...r.map((x) => x.left)),
      inteiros: r.filter((x) => x.left >= 0 && x.right <= innerWidth).length,
      cortados: r.filter((x) => x.left < innerWidth && x.right > innerWidth).length,
      escala: Math.min(...cards.map((e, i) => r[i].width / e.offsetWidth)),
    };
  });
  await expect.poll(async () => (await medida()).min).toBeGreaterThanOrEqual(0);
  const m = await medida();
  expect(m.inteiros).toBeGreaterThan(0);
  expect(m.cortados).toBe(0);
  expect(m.escala).toBeGreaterThanOrEqual(0.44);
  await ctx.close();
});

test("UX-17: no Tab a paleta vem antes dos elementos do desenho e o card em foco tem anel", async ({ page }) => {
  await abrir(page);
  await page.locator("body").click({ position: { x: 2, y: 2 } });
  let achouPaleta = -1;
  let achouNo = -1;
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    const onde = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement | null;
      return { paleta: !!e?.closest("nav[aria-label='Elementos do fluxograma']"), no: !!e?.classList.contains("react-flow__node") };
    });
    if (onde.paleta && achouPaleta < 0) achouPaleta = i;
    if (onde.no && achouNo < 0) {
      achouNo = i;
      const contorno = await page.evaluate(() => getComputedStyle(document.activeElement as Element).outlineStyle);
      expect(contorno).toBe("solid");
    }
  }
  expect(achouPaleta).toBeGreaterThanOrEqual(0);
  expect(achouNo).toBeGreaterThanOrEqual(0);
  expect(achouPaleta).toBeLessThan(achouNo);
});

test("UX-15: nenhum texto de interface do desenho abaixo de 11 px", async ({ page }) => {
  await abrir(page, 1440, 900);
  const pequenos = await page.evaluate(() => {
    const out: string[] = [];
    // A atribuição "React Flow" é da biblioteca (licença) e não entra na conta.
    for (const el of document.querySelectorAll<HTMLElement>(".react-flow__node *, .react-flow__panel:not(.react-flow__attribution) *, [data-testid=barra-status] *")) {
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())) continue;
      const px = parseFloat(getComputedStyle(el).fontSize);
      if (px < 11) out.push(`${el.textContent?.trim().slice(0, 24)} ${px}px`);
    }
    return out;
  });
  expect(pequenos).toEqual([]);
});
