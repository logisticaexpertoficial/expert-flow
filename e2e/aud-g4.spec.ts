import { expect, test, type Locator, type Page } from "@playwright/test";
import { CORES_CARGO } from "../src/lib/coresCargo";

async function posicao(no: Locator) {
  return no.evaluate((el) => (el as HTMLElement).style.transform);
}

async function arrastar(page: Page, no: Locator) {
  const titulo = no.getByTestId("titulo-caixa");
  const caixa = (await titulo.boundingBox())!;
  await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  await page.mouse.down();
  await page.mouse.move(caixa.x + caixa.width / 2 + 60, caixa.y + caixa.height / 2 + 35, { steps: 15 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: false, painel: false }));
  });
});

test("aud-07: dois arrastos preservam textos, desfazem por gesto e persistem ao recarregar", async ({ page }) => {
  await page.goto("/app");
  const no = page.locator(".react-flow__node-etapa").first();
  await expect(no).toBeVisible();
  await no.getByTestId("titulo-caixa").click();
  await page.waitForTimeout(400); // Termina o deslocamento para deixar o card visível.
  // O segundo cargo mantém a cor do índice original, mesmo com seletor filtrado.
  const segundoCargo = page.locator(".react-flow__node-etapa").nth(1).getByTestId("card-cargo").locator("span[title]");
  const rgb = CORES_CARGO[1].slice(1).match(/../g)!.map((hex) => parseInt(hex, 16));
  await expect(segundoCargo).toHaveCSS("background-color", `rgb(${rgb.join(", ")})`);
  const inicial = await posicao(no);
  const texto = await no.innerText();
  await arrastar(page, no);
  const primeira = await posicao(no);
  expect(primeira).not.toBe(inicial);
  expect(await no.innerText()).toBe(texto);
  await arrastar(page, no);
  const segunda = await posicao(no);
  expect(segunda).not.toBe(primeira);
  await page.keyboard.press("Control+z");
  await expect.poll(() => posicao(no)).toBe(primeira);
  await page.keyboard.press("Control+z");
  await expect.poll(() => posicao(no)).toBe(inicial);
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(() => posicao(no)).toBe(primeira);
  await expect(page.getByText("Salvo neste navegador", { exact: true })).toBeVisible();
  await page.reload();
  await expect.poll(() => posicao(no)).toBe(primeira);
  expect(await no.innerText()).toBe(texto);
});

test("aud-09: diálogos sob demanda abrem, fecham e reabrem sem erros", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  await page.goto("/app");
  await page.getByRole("button", { name: "Mostrar navegação", exact: true }).click();
  const modelos = page.getByRole("button", { name: "Modelos por área", exact: true });
  await modelos.focus();
  await modelos.click();
  await expect(page.getByRole("dialog", { name: "Modelos por área", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Fechar modelos", exact: true }).click();
  await page.getByRole("button", { name: "Novo fluxo a partir de texto", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Rascunho a partir de texto", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Fechar rascunho", exact: true }).click();
  const entregar = page.getByRole("button", { name: "Entregar ao cliente", exact: true });
  await entregar.click();
  await expect(page.getByRole("dialog", { name: "Entregar ao cliente", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Entregar ao cliente", exact: true })).toHaveCount(0);
  await entregar.click();
  await expect(page.getByRole("dialog", { name: "Entregar ao cliente", exact: true })).toBeVisible();
  expect(erros).toEqual([]);
});
