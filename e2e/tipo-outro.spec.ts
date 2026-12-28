import { expect, test, type Page } from "@playwright/test";

// v0.5.8 — Recursos: escolher "Outro" abre um campo para escrever o tipo real; persiste e duplica.
// Capturas em .smoke/tipo-outro/ (fora do git).

const DIR = ".smoke/tipo-outro";
const foto = (page: Page, nome: string) => page.screenshot({ path: `${DIR}/${nome}.png` });
const painel = (page: Page) => page.getByTestId("painel-cadastro");
const NOME = "Reach truck do CD";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
});

test("tipo Outro: digitar tipo personalizado, recarregar, persistiu; editar e duplicar", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/app");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.getByTestId("topo-recursos").click();
  const itens = painel(page).getByTestId("item-recurso");
  const antes = await itens.count();
  await painel(page).getByRole("button", { name: "Adicionar equipamento" }).first().click();
  await expect(itens).toHaveCount(antes + 1);
  const novo = itens.last();
  await novo.getByLabel("Nome do equipamento").fill(NOME);

  // Tipo sugerido: sem campo extra.
  await novo.getByLabel("Tipo do equipamento").selectOption("empilhadeira");
  await expect(novo.getByTestId("tipo-personalizado")).toHaveCount(0);

  // Outro: aparece "Qual tipo?" com foco, e aceita texto livre.
  await novo.getByLabel("Tipo do equipamento").selectOption("outro");
  const tipo = novo.getByTestId("tipo-personalizado");
  await expect(tipo).toBeVisible();
  await expect(tipo).toBeFocused();
  await expect(novo).toContainText("sem descrição, aparece como “Outro”");
  await page.waitForTimeout(200);
  await foto(page, "1-outro-campo-vazio");
  await page.keyboard.type("Reach truck");
  await expect(tipo).toHaveValue("Reach truck");
  await page.waitForTimeout(200);
  await foto(page, "2-outro-digitado");

  // Persistência (IndexedDB) após recarregar.
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.getByTestId("topo-recursos").click();
  const salvo = painel(page).getByTestId("item-recurso").last();
  const editar = salvo.getByRole("button", { name: `Editar ${NOME}` });
  if (await editar.count()) await editar.click();
  await expect(salvo.getByLabel("Tipo do equipamento")).toHaveValue("outro");
  await expect(salvo.getByTestId("tipo-personalizado")).toHaveValue("Reach truck");
  await expect(salvo.getByTestId("tipo-personalizado")).not.toBeFocused();

  // Editar o tipo existente.
  await salvo.getByTestId("tipo-personalizado").fill("Empilhadeira a gás");
  await expect(salvo.getByTestId("tipo-personalizado")).toHaveValue("Empilhadeira a gás");
  await page.waitForTimeout(200);
  await foto(page, "3-recarregado-editado");

  // Duplicar preserva.
  await salvo.getByRole("button", { name: `Duplicar equipamento ${NOME}` }).click();
  const copia = painel(page).getByTestId("item-recurso").filter({ hasText: `Cópia de ${NOME}` });
  await expect(copia).toHaveCount(1);
  const editarCopia = copia.getByRole("button", { name: `Editar Cópia de ${NOME}` });
  if (await editarCopia.count()) await editarCopia.click();
  await expect(copia.getByTestId("tipo-personalizado")).toHaveValue("Empilhadeira a gás");
  await page.waitForTimeout(200);
  await foto(page, "4-duplicado");

  // Na atividade, o rótulo mostra o tipo escrito.
  await page.keyboard.press("Escape");
  await expect(painel(page)).toHaveCount(0);
  await page.locator(".react-flow__node-etapa").first().click();
  await page.waitForTimeout(700);
  const fs = page.getByTestId("linha-recursos");
  await expect(fs).toBeVisible();
  await fs.getByRole("button", { expanded: false }).click();
  await expect(fs.getByRole("checkbox", { name: new RegExp(NOME.replace(/[[\]]/g, "\$&")) }).first()).toBeVisible();
  await foto(page, "5-rotulo-na-atividade");

  // Limpeza.
  await page.getByTestId("topo-recursos").click();
  for (const nome of [`Cópia de ${NOME}`, NOME]) {
    await painel(page).getByRole("button", { name: `Excluir equipamento ${nome}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
  }
  await expect(painel(page).getByTestId("item-recurso")).toHaveCount(antes);
  expect(erros).toEqual([]);
});
