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

/** Conectores a menos de 8 px na tela, linhas sobre nomes de Decisão/evento e textos de fase na divisa. */
const problemas = (page: Page) => page.evaluate(() => {
  type P = { x: number; y: number };
  const zoom = new DOMMatrix(getComputedStyle(document.querySelector(".react-flow__viewport")!).transform).a;
  const linhas = [...document.querySelectorAll(".react-flow__edge")].map((g) => {
    const caminho = g.querySelector<SVGPathElement>(".react-flow__edge-path")!;
    // Vértices do traçado: nas curvas vale o ponto de controle (o canto do degrau).
    const vertices: P[] = [...caminho.getAttribute("d")!.matchAll(/([MLQ])\s*(-?[\d.]+),(-?[\d.]+)/g)].map((m) => ({ x: +m[2], y: +m[3] }));
    const [, origem, destino] = g.getAttribute("data-testid")!.replace("rf__edge-", "").split("-");
    const matriz = caminho.getScreenCTM()!;
    const tela: DOMPoint[] = [];
    for (let l = 0, total = caminho.getTotalLength(); l <= total; l += 2) tela.push(caminho.getPointAtLength(l).matrixTransform(matriz));
    return { origem, destino, vertices, tela };
  });
  const ate = (p: P, a: P, b: P) => Math.hypot(
    Math.max(Math.min(a.x, b.x) - p.x, 0, p.x - Math.max(a.x, b.x)),
    Math.max(Math.min(a.y, b.y) - p.y, 0, p.y - Math.max(a.y, b.y)));
  const perto: string[] = [];
  linhas.forEach((m, i) => linhas.slice(i + 1).forEach((n) => {
    if (m.origem === n.origem || m.destino === n.destino) return;
    let menor = Infinity;
    for (const [x, y] of [[m, n], [n, m]]) {
      for (const p of x.vertices) for (let k = 1; k < y.vertices.length; k++) menor = Math.min(menor, ate(p, y.vertices[k - 1], y.vertices[k]) * zoom);
    }
    if (menor < 8) perto.push(`${m.origem}>${m.destino} × ${n.origem}>${n.destino}: ${menor.toFixed(1)} px`);
  }));
  const riscos = [...document.querySelectorAll('[data-testid="titulo-elemento"]')].flatMap((nome) => {
    const faixa = document.createRange();
    faixa.selectNodeContents(nome);
    const caixas = [...faixa.getClientRects()];
    return linhas.filter((l) => l.tela.some((p) => caixas.some((c) => p.x > c.left && p.x < c.right && p.y > c.top && p.y < c.bottom)))
      .map((l) => `${l.origem}>${l.destino} risca ${nome.textContent}`);
  });
  const divisa = [...document.querySelectorAll(".react-flow__node-raia")].flatMap((fase) => {
    const base = fase.getBoundingClientRect().bottom;
    return [...fase.querySelectorAll('[data-testid="cabecalho-raia"] span')]
      .filter((t) => t.getBoundingClientRect().height > 0 && t.getBoundingClientRect().bottom > base - 4)
      .map((t) => `${t.textContent}: ${(base - t.getBoundingClientRect().bottom).toFixed(1)} px`);
  });
  return { linhas: linhas.length, perto, riscos, divisa };
});

for (const largura of [1280, 1366, 1440, 1920]) {
  test(`PCP em ${largura} px: conectores separados, nomes sem risco e fases dentro da divisa`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 900 });
    await criar(page, "PCP");
    for (const cenario of ["Atual", "Proposto"]) {
      await page.getByRole("button", { name: new RegExp("^" + cenario) }).first().click();
      await botao(page, "Enquadrar fluxo").click();
      await expect.poll(async () => {
        const { linhas, ...resto } = await problemas(page);
        return linhas > 0 ? resto : null;
      }, { message: cenario }).toEqual({ perto: [], riscos: [], divisa: [] });
    }
  });
}

/** Abre o link compartilhado e o relatório a partir do modelo Expedição. */
async function entregar(page: Page) {
  await criar(page, "Expedição");
  await botao(page, "Entregar ao cliente").click();
  const link = page.getByTestId("abrir-compartilhado");
  await expect(link).toHaveAttribute("href", /\/compartilhar/);
  return (await link.getAttribute("href"))!;
}

test("link compartilhado em 390 px: abre legível, avisa que continua e tem visor alto", async ({ page }) => {
  const href = await entregar(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(href);
  await expect(page.getByTestId("aviso-continuidade-visor").first()).toBeVisible();

  const visores = () => page.locator(".visor").evaluateAll((lista) => lista.map((v) => {
    const quadro = v.getBoundingClientRect();
    const titulos = [...v.querySelectorAll<SVGTextElement>("g[data-forma=etapa] > text:first-of-type")];
    const escala = (t: SVGTextElement) => Number(t.getAttribute("font-size")) * t.getScreenCTM()!.a;
    const dentro = (e: Element) => { const r = e.getBoundingClientRect(); return r.left >= quadro.left - 1 && r.right <= quadro.right + 1 && r.top >= quadro.top - 1 && r.bottom <= quadro.bottom + 1; };
    return { altura: quadro.height, titulo: Math.min(...titulos.map(escala)), inicio: dentro(v.querySelector("g[data-forma=inicio] ellipse")!) };
  }));
  await expect.poll(async () => (await visores()).length).toBe(2);
  await page.screenshot({ path: test.info().outputPath("compartilhar-390.png"), fullPage: true });
  for (const v of await visores()) {
    expect(v.titulo).toBeGreaterThanOrEqual(9);
    expect(v.altura).toBeGreaterThanOrEqual(280);
    expect(v.inicio).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  // Ajustar mostra tudo; ampliar de novo devolve a altura útil.
  await botao(page, "Ajustar").first().click();
  await expect(page.getByTestId("aviso-continuidade-visor")).toHaveCount(1);
  await page.getByTitle("Aumentar zoom").first().click();
  await expect.poll(async () => (await visores())[0].altura).toBeGreaterThanOrEqual(280);

  await botao(page, "Tela cheia").first().click();
  await expect(botao(page, "Sair da tela cheia")).toBeVisible();
  await botao(page, "Sair da tela cheia").click();

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
  await expect.poll(async () => (await visores()).length).toBe(2);
  await expect(page.getByTestId("aviso-continuidade-visor")).toHaveCount(0);
  await page.getByTitle("Aumentar zoom").first().click();
  await expect.poll(async () => (await visores())[0].altura).toBeGreaterThanOrEqual(280);
});

test("mapa no celular (Expedição): início e pelo menos 2 atividades inteiras, sem card cortado", async ({ page }) => {
  await criar(page, "Expedição");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.getByRole("button", { name: /Mapa/ }).first().click();
  const contar = () => page.evaluate(() => {
    const caixas = (s: string) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect());
    const inteiro = (r: DOMRect) => r.left >= 0 && r.right <= innerWidth;
    return {
      atividades: caixas(".react-flow__node-etapa").filter(inteiro).length >= 2,
      inicio: caixas(".react-flow__node-inicio").every(inteiro),
      cortados: caixas(".react-flow__node:not(.react-flow__node-raia)").filter((r) => r.left < innerWidth && r.right > innerWidth).length,
    };
  });
  await expect.poll(contar).toEqual({ atividades: true, inicio: true, cortados: 0 });
  await page.screenshot({ path: test.info().outputPath("mapa-390.png") });
});

test("relatório da Expedição: textos, percentuais, fontes, horas e paginação", async ({ page }) => {
  const href = await entregar(page);
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  const relatorio = page.locator("article.relatorio");
  await expect(relatorio).toBeVisible();
  await expect(relatorio.getByTestId("recorte-oportunidades")).toContainText("5 de 6 atividades manuais ou híbridas");
  const texto = await relatorio.innerText();
  expect(texto).not.toContain("Gente");
  expect(texto).toContain("Pessoas");
  // Equipamentos no Atual: o mesmo percentual no gráfico de composição e no "Custo por modo".
  const noGrafico = /Equipamentos R\$\s?[\d.,]+ \(([\d,]+%)\)/.exec(texto)![1];
  const naTabela = /Equipamentos: R\$\s?[\d.,]+\/mês \(([\d,]+%)\)/.exec(texto)![1];
  expect(noGrafico).toBe(naTabela);

  await page.emulateMedia({ media: "print" });
  const fontes = await relatorio.locator(".secao-custos table :is(th, td)").evaluateAll((c) => c.map((e) => parseFloat(getComputedStyle(e).fontSize) * 0.75));
  expect(Math.min(...fontes)).toBeGreaterThanOrEqual(8.49);
  const paginar = async (nome: string) => {
    const caminho = test.info().outputPath(nome);
    await page.pdf({ path: caminho, preferCSSPageSize: true, printBackground: true });
    return Number(/Pages:\s+(\d+)/.exec(execFileSync("pdfinfo", [caminho], { encoding: "utf8" }))![1]);
  };
  const comCustos = await paginar("com-custos.pdf");
  console.log("páginas com custos:", comCustos);
  expect(comCustos).toBeLessThanOrEqual(13);
  await page.emulateMedia({ media: "screen" });

  // O link entregue sai sem valores em R$ por padrão.
  await page.goto(href);
  await expect(page.getByTestId("tabela-horas")).toBeVisible();
  const coluna = await page.getByTestId("tabela-horas").evaluate((t) => {
    const indice = [...t.querySelectorAll("thead th")].findIndex((th) => th.textContent === "Vezes/mês");
    const celulas = [...t.querySelectorAll(`tr > :nth-child(${indice + 1})`)];
    const linha = t.querySelector("tbody tr")!.children;
    return {
      alinhamento: [...new Set(celulas.map((c) => getComputedStyle(c).textAlign))],
      nome: parseFloat(getComputedStyle(linha[0]).fontSize),
      numero: parseFloat(getComputedStyle(linha[indice]).fontSize),
    };
  });
  expect(coluna.alinhamento).toEqual(["right"]);
  expect(coluna.numero).toBeLessThanOrEqual(coluna.nome);
  await page.emulateMedia({ media: "print" });
  const semCustos = await paginar("sem-custos.pdf");
  console.log("páginas sem custos:", semCustos);
  expect(semCustos).toBeLessThanOrEqual(5);
});
