import { expect, test } from "@playwright/test";
import { versaoApp } from "../src/lib/versao";

test("Expedição mantém eventos inteiros e SIM dentro dos detalhes nas duas entregas", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false }));
  });
  await page.goto("/app");
  await expect(page.getByText(`Expert Flow · v${versaoApp} ·`)).toBeVisible();
  const botao = (name: string) => page.getByRole("button", { name, exact: true });
  await botao("Modelos por área").click();
  await botao("Criar em novo cliente: Expedição").click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(botao("Expedição")).toBeVisible();
  // Alças de Início e Fim: invisíveis em repouso, visíveis no hover.
  for (const tipo of ["inicio", "fim"]) {
    const no = page.locator(`.react-flow__node-${tipo}`).first();
    const alca = no.locator(".react-flow__handle").first();
    await page.mouse.move(0, 0);
    await expect(alca).toHaveCSS("opacity", "0");
    await no.hover();
    await expect(alca).toHaveCSS("opacity", "1");
  }
  await botao("Entregar ao cliente").click();
  const compartilhado = page.getByTestId("abrir-compartilhado");
  await expect(compartilhado).toHaveAttribute("href", /compartilhar#p=/);
  const href = await compartilhado.getAttribute("href");
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  for (const rota of ["relatorio", "compartilhar"]) {
    if (rota === "compartilhar") await page.goto(href!);
    await expect(page).toHaveURL(new RegExp("/" + rota));
    const detalhes = page.getByTestId("detalhe-desenho");
    await expect(detalhes.first()).toBeVisible();
    for (const bloco of await detalhes.all()) {
      for (const [tipo, nome] of [["inicio", "Volumes embalados"], ["fim", "Caminhão liberado"]]) {
        const linhas = bloco.locator(`[data-forma="${tipo}"] tspan`);
        expect((await linhas.allTextContents()).join(" ")).toBe(nome);
      }
    }
    // Cada figura só mostra SIM/NÃO quando contém o losango de origem, e sem cortar.
    let rotulos = 0;
    for (const figura of await detalhes.locator("figure").all()) {
      const medidas = await figura.locator("svg > g > text[data-origem]").evaluateAll(textos =>
        (textos as SVGTextElement[]).filter(t => ["SIM", "NÃO"].includes(t.lastChild?.textContent ?? "")).map(t => {
          const svg = t.ownerSVGElement!;
          const v = svg.viewBox.baseVal;
          const b = t.getBBox();
          return {
            temOrigem: !!svg.querySelector(`[data-forma="decisao"][data-id="${CSS.escape(t.dataset.origem!)}"]`),
            folga: Math.min(b.x - v.x, b.y - v.y, v.x + v.width - b.x - b.width, v.y + v.height - b.y - b.height),
          };
        }));
      for (const m of medidas) {
        expect(m.temOrigem).toBe(true);
        expect(m.folga).toBeGreaterThanOrEqual(1.5);
      }
      rotulos += medidas.length;
    }
    expect(rotulos).toBeGreaterThan(0);
    if (rota === "relatorio") await page.pdf({ path: test.info().outputPath("expedicao.pdf"), preferCSSPageSize: true });
  }
});
