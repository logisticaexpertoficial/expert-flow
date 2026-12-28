import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("passagens exibem o ícone ou o texto no canvas, no relatório e no SVG", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: true }));
  });
  await page.goto("/app");
  await page.getByRole("button", { name: "Faturamento de convênios", exact: true }).click();

  const semTexto = "Passagem: Recepcionista → Analista de faturamento";
  const comTexto = "Passagem: Analista de faturamento → Gerente administrativo";
  const icone = page.getByRole("img", { name: `⇄ — ${semTexto}`, exact: true });
  await expect(icone).toBeVisible();
  await expect(icone).toHaveText(`${semTexto}⇄`);
  await expect(icone.locator("title")).toHaveText(semTexto);
  await expect(page.getByTestId("rf__edge-e-receber-conferir").locator(".react-flow__edge-path"))
    .toHaveCSS("stroke", "rgb(120, 102, 87)");
  await expect(page.locator(".react-flow__edge-text").filter({ hasText: /Cargo/ })).toHaveCount(0);
  await expect(page.getByRole("listitem").filter({ hasText: "Passagem entre cargos" })).toHaveText("⇄ Passagem entre cargos");

  const aresta = page.getByTestId("rf__edge-e-lancar-aprovar");
  await aresta.dispatchEvent("click");
  await page.getByLabel("Rótulo do conector").fill("Sim");
  await page.getByLabel("Rótulo do conector").blur();
  const sim = page.getByRole("img", { name: `SIM — ${comTexto}`, exact: true });
  await expect(sim).toBeVisible();
  await expect(sim).toHaveText(`${comTexto}SIM`);
  await expect(sim.locator("title")).toHaveText(comTexto);

  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  const desenho = page.getByRole("img", { name: "Desenho do processo", exact: true }).first();
  await page.emulateMedia({ media: "print" });
  for (const [texto, passagem] of [["⇄", semTexto], ["SIM", comTexto]]) {
    const rotulo = desenho.locator(`text[aria-label="${texto} — ${passagem}"]`);
    await expect(rotulo).toBeVisible();
    await expect(rotulo.locator("title")).toHaveText(passagem);
    await expect(rotulo.locator("..").locator("path")).toHaveAttribute("stroke", "#786657");
  }
  await page.emulateMedia({ media: "screen" });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByTestId("exportar-atual").getByRole("button", { name: "Baixar SVG" }).click(),
  ]);
  const svg = await readFile(await download.path(), "utf8");
  expect(svg).toContain(`<title>${semTexto}</title>⇄</text>`);
  expect(svg).toContain(`<title>${comTexto}</title>SIM</text>`);
  expect(svg).not.toMatch(/>Cargo<\/text>/);
});
