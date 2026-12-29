import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

const botao = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function criar(page: Page, modelo: string) {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:dica-nav:v1", "1");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false }));
  });
  await page.goto("/app");
  await botao(page, "Modelos por área").click();
  await page.getByRole("button", { name: new RegExp("^Criar em novo cliente: " + modelo) }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
}

/** Textos de fase e cards que ficam embaixo dos controles ou da miniatura. */
const cobertos = (page: Page) => page.evaluate(() => {
  const paineis = [...document.querySelectorAll(".react-flow__controls, .react-flow__minimap")].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
  const alvos = [...document.querySelectorAll('[data-testid="cabecalho-raia"], .react-flow__node:not(.react-flow__node-raia)')];
  return alvos.flatMap((alvo) => {
    const a = alvo.getBoundingClientRect();
    return paineis.some((p) => a.left < p.right && a.right > p.left && a.top < p.bottom && a.bottom > p.top) ? [alvo.textContent ?? ""] : [];
  });
});

for (const largura of [1280, 1366, 1440, 1920]) {
  test(`PCP em ${largura} px: controles e miniatura não cobrem fases nem cards (Atual e Proposto)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 900 });
    await criar(page, "PCP");
    for (const cenario of ["Atual", "Proposto"]) {
      await page.getByRole("button", { name: new RegExp("^" + cenario) }).first().click();
      await botao(page, "Enquadrar fluxo").click();
      await expect.poll(() => cobertos(page), { message: cenario }).toEqual([]);
    }
  });
}

test("Expedição: PDF com custos compacto, modo nas oportunidades e link compartilhado amplo", async ({ page }) => {
  await criar(page, "Expedição");
  await botao(page, "Entregar ao cliente").click();
  const linkCompartilhado = page.getByTestId("abrir-compartilhado");
  await expect(linkCompartilhado).toHaveAttribute("href", /\/compartilhar/);
  const href = (await linkCompartilhado.getAttribute("href"))!;
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  const relatorio = page.locator("article.relatorio");
  await expect(relatorio).toBeVisible();
  const oportunidades = relatorio.getByTestId("tabela-oportunidades").locator("tbody tr");
  await expect(relatorio.getByTestId("modo-oportunidade")).toHaveCount(await oportunidades.count());

  await page.emulateMedia({ media: "print" });
  const caminho = test.info().outputPath("expedicao.pdf");
  await page.pdf({ path: caminho, preferCSSPageSize: true, printBackground: true });
  expect(Number(/Pages:\s+(\d+)/.exec(execFileSync("pdfinfo", [caminho], { encoding: "utf8" }))![1])).toBeLessThanOrEqual(13);
  const paginas = execFileSync("pdftotext", ["-layout", caminho, "-"], { encoding: "utf8" }).split("\f");
  const comTitulo = paginas.filter((p) => p.includes("Custo por modo de execução"));
  expect(comTitulo).toHaveLength(2);
  // A nota que fecha o bloco está na mesma página do título: o bloco não se parte.
  for (const p of comTitulo) expect(p.replace(/\s+/g, " ")).toContain("total do fluxo.");
  const texto = paginas.join(" ").replace(/\s+/g, " ");
  expect(texto).not.toContain("Valores e composição do custo");
  const comparativo = texto.slice(texto.indexOf("Diferença por atividade"), texto.indexOf("Premissas e metodologia"));
  expect(comparativo.match(/Total \/ mês/g)).toHaveLength(1);
  expect(texto.match(/Pontuação de 0 a 100/g)).toHaveLength(1);
  await page.emulateMedia({ media: "screen" });

  await page.goto(href);
  await expect.poll(() => page.title()).toMatch(/^Expedição.+Expert Flow$/);
  // Parte da altura do visor ocupada pelo desenho, no computador e no celular.
  const fatias = () => page.locator(".visor").evaluateAll((visores) => visores.map((v) => {
    const svg = v.querySelector("svg")!;
    const caixa = svg.viewBox.baseVal;
    const escala = Math.min(svg.clientWidth / caixa.width, svg.clientHeight / caixa.height);
    // v0.12.1: no celular o visor abre ampliado; vale o tamanho já com o zoom.
    const zoom = new DOMMatrix(getComputedStyle(svg.closest<HTMLElement>(".visor > div")!).transform).a;
    return (caixa.height * escala * zoom) / v.clientHeight;
  }));
  for (const tela of [page.viewportSize()!, { width: 390, height: 844 }]) {
    await page.setViewportSize(tela);
    await expect.poll(async () => {
      const f = await fatias();
      return f.length ? Math.min(...f) : 0;
    }, { message: `${tela.width} px` }).toBeGreaterThanOrEqual(0.7);
  }
});

test("celular 390 px: condição da decisão na lista, mapa no começo e seletor de tipo legível", async ({ page }) => {
  await criar(page, "Expedição");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByTestId("condicao-decisao")).toHaveText("Se SIM · Falta ou avaria de volume?");

  await page.getByRole("region", { name: "Atividades do fluxo" }).getByRole("button").first().click();
  const seletor = page.getByTestId("seletor-tipo");
  await seletor.scrollIntoViewIfNeeded();
  const { texto, largura } = await seletor.evaluate((s: HTMLSelectElement) => {
    const contexto = document.createElement("canvas").getContext("2d")!;
    const estilo = getComputedStyle(s);
    contexto.font = `${estilo.fontSize} ${estilo.fontFamily}`;
    return { texto: Math.max(...[...s.options].map((o) => contexto.measureText(o.text).width)), largura: s.clientWidth };
  });
  expect(largura).toBeGreaterThan(texto + 24);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: /Mapa/ }).first().click();
  await expect(page.getByTestId("aviso-continuidade")).toBeVisible();
  // O mapa ainda se posiciona depois que o aviso aparece: espera assentar.
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll(".react-flow__node:not(.react-flow__node-raia)")]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.left < innerWidth && r.right > innerWidth; }).length)).toBe(0);
});
