import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// F5: copiar/colar/duplicar com desfazer, Checar fluxo e exportar SVG/PNG. Capturas em .smoke/f5/.

const DIR = ".smoke/f5";

async function abrir(page: Page) {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  await page.goto("/app");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(300);
}

test("F5: Ctrl+D duplica a atividade selecionada; Ctrl+Z desfaz num passo; Ctrl+Shift+Z refaz; Ctrl+C/V copia e cola", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await abrir(page);
  const nos = page.locator(".react-flow__node-etapa");
  const antes = await nos.count();
  await nos.first().click();
  await page.keyboard.press("Control+d");
  await expect(nos).toHaveCount(antes + 1);
  await page.keyboard.press("Control+z");
  await expect(nos).toHaveCount(antes);
  await page.keyboard.press("Control+Shift+z");
  await expect(nos).toHaveCount(antes + 1);
  // Copiar e colar duas vezes: +2, e um único Ctrl+Z tira só a última colagem.
  await page.keyboard.press("Control+z");
  await expect(nos).toHaveCount(antes);
  await nos.first().click();
  await page.keyboard.press("Control+c");
  await page.keyboard.press("Control+v");
  await expect(nos).toHaveCount(antes + 1);
  await page.keyboard.press("Control+v");
  await expect(nos).toHaveCount(antes + 2);
  await page.keyboard.press("Control+z");
  await expect(nos).toHaveCount(antes + 1);
  await page.keyboard.press("Control+z");
  await expect(nos).toHaveCount(antes);
  await page.keyboard.press("Control+Shift+z");
  await expect(nos).toHaveCount(antes + 1);
  await page.keyboard.press("Control+Shift+z");
  await expect(nos).toHaveCount(antes + 2);
  await page.screenshot({ path: `${DIR}/1-colar.png` });
  expect(erros).toEqual([]);
});

test("F5: Checar fluxo aponta atividade solta e o clique seleciona o elemento", async ({ page }) => {
  await abrir(page);
  // Duplicar só um card cria uma atividade sem conectores.
  await page.locator(".react-flow__node-etapa").first().click();
  await page.keyboard.press("Control+d");
  const checar = page.getByTestId("checar-fluxo");
  await expect(checar).toBeVisible();
  await checar.locator("summary").click();
  const item = checar.getByRole("button", { name: /não está ligada a nada/ }).first();
  await expect(item).toBeVisible();
  await page.screenshot({ path: `${DIR}/2-checar-fluxo.png` });
  await item.click();
  await expect(page.getByLabel("Painel lateral")).toBeVisible();
});

test("F5: Baixar SVG e PNG; compartilhamento sem R$ gera imagem sem R$", async ({ page, browser }) => {
  await abrir(page);
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  const dialogo = page.getByRole("dialog", { name: "Entregar ao cliente" });
  const prev = dialogo.getByTestId("abrir-compartilhado");
  await expect(prev).toHaveAttribute("href", /\/compartilhar#p=/);
  const href = (await prev.getAttribute("href"))!;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "pt-BR" });
  const cli = await ctx.newPage();
  await cli.goto(href);
  await expect(cli.getByTestId("aviso-sem-custos")).toBeVisible();
  const barra = cli.getByTestId("exportar-atual");
  const [svgDl] = await Promise.all([cli.waitForEvent("download"), barra.getByRole("button", { name: "Baixar SVG" }).click()]);
  expect(svgDl.suggestedFilename()).toMatch(/-atual\.svg$/);
  await svgDl.saveAs(`${DIR}/fluxo.svg`);
  const svg = readFileSync(`${DIR}/fluxo.svg`, "utf8");
  expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
  expect(svg).toContain("<svg");
  expect(svg).not.toMatch(/R\$\s?\d/);
  const [pngDl] = await Promise.all([cli.waitForEvent("download"), barra.getByRole("button", { name: "Baixar PNG" }).click()]);
  expect(pngDl.suggestedFilename()).toMatch(/-atual\.png$/);
  await pngDl.saveAs(`${DIR}/fluxo.png`);
  const png = readFileSync(`${DIR}/fluxo.png`);
  expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  expect(png.length).toBeGreaterThan(5000);
  await ctx.close();
});

test("F6: modelos do relatório — estratégico enxuto, operacional sem R$, personalizado e escolha lembrada", async ({ page }) => {
  await abrir(page);
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  await expect(page.getByTestId("capa")).toBeVisible();
  const rel = page.locator("article.relatorio");
  // Tático (padrão) = completo, como sempre foi.
  await expect(rel).toContainText("Comparativo por atividade");
  await expect(rel).toContainText("Custo/hora por cargo");
  // Estratégico: sem desenhos, sem comparativo por atividade, sem R$/h por cargo.
  await page.getByTestId("modelo-estrategico").click();
  await expect(rel).toContainText("Sumário executivo");
  await expect(rel).not.toContainText("Comparativo por atividade");
  await expect(rel).not.toContainText("Custo/hora por cargo");
  await expect(rel.locator("svg[aria-label='Desenho do processo']")).toHaveCount(0);
  await page.screenshot({ path: `${DIR}/4-estrategico.png`, fullPage: true });
  // Operacional: nenhum valor em R$.
  await page.getByTestId("modelo-operacional").click();
  await expect(page.getByTestId("aviso-sem-custos")).toBeVisible();
  expect(await rel.innerText()).not.toMatch(/R\$\s?\d/);
  // Personalizado: desmarcar uma seção a tira do relatório; escolha lembrada após recarregar.
  await page.getByTestId("modelo-personalizado").click();
  await page.getByLabel("Premissas e metodologia").uncheck();
  await expect(rel).not.toContainText("Premissas e metodologia");
  await page.reload();
  await expect(page.getByTestId("modelo-personalizado")).toHaveAttribute("aria-checked", "true");
  await expect(rel).not.toContainText("Premissas e metodologia");
});
