import { expect, test, type Page } from "@playwright/test";

// v0.5.9 — Recursos: lista de tipos livre (adicionar, renomear default, usar, excluir) e persiste no reload.
// Capturas em .smoke/tipos-livres/ (fora do git).

const DIR = ".smoke/tipos-livres";
const foto = (page: Page, nome: string) => page.screenshot({ path: `${DIR}/${nome}.png` });
const painel = (page: Page) => page.getByTestId("painel-cadastro");
const NOME = "Equipamento tipos livres";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
});

async function abrirRecurso(page: Page) {
  await page.getByTestId("topo-recursos").click();
  const item = painel(page).getByTestId("item-recurso").filter({ hasText: NOME });
  const editar = item.getByRole("button", { name: `Editar ${NOME}` });
  if (await editar.count()) await editar.click();
  return item;
}

test("tipos livres: novo tipo pelo select, renomear default, gerenciar lista, persistir e excluir", async ({ page }) => {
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
  const novo = itens.last();
  await novo.getByLabel("Nome do equipamento").fill(NOME);

  // 1) "+ Novo tipo…" no select: campo inline, nome livre entra na lista e já fica selecionado.
  const select = novo.getByLabel("Tipo do equipamento");
  await select.selectOption({ label: "+ Novo tipo…" });
  const campoNovo = novo.getByLabel("Nome do novo tipo");
  await expect(campoNovo).toBeFocused();
  await page.keyboard.type("Reach truck");
  await page.waitForTimeout(150);
  await foto(page, "1-novo-tipo-inline");
  await page.keyboard.press("Enter");
  await expect(novo.getByLabel("Nome do novo tipo")).toHaveCount(0);
  await expect(select.locator("option:checked")).toHaveText("Reach truck");
  await expect(novo.getByTestId("tipo-recurso-linha")).toHaveText("Reach truck");

  // Duplicado suave: mesmo nome sem caixa/acento reaproveita o tipo existente (não cria outro).
  await select.selectOption({ label: "+ Novo tipo…" });
  await page.keyboard.type("reach TRUCK");
  await page.keyboard.press("Enter");
  await expect(select.locator("option", { hasText: /^Reach truck$/ })).toHaveCount(1);

  // 2) Editar lista: renomear um default (Doca) e ver o rótulo refletir em quem usa.
  await select.selectOption({ label: "Doca" });
  await novo.getByTestId("abrir-gerenciar-tipos").click();
  const lista = novo.getByTestId("gerenciar-tipos");
  await expect(lista).toBeVisible();
  const doca = lista.getByLabel("Nome do tipo Doca", { exact: true });
  await doca.fill("Doca niveladora");
  await doca.press("Enter");
  await expect(novo.getByTestId("tipo-recurso-linha")).toHaveText("Doca niveladora");
  await expect(select.locator("option:checked")).toHaveText("Doca niveladora");

  // Esc desfaz a edição sem fechar o painel.
  const esteira = lista.getByLabel("Nome do tipo Esteira / transportador");
  await esteira.fill("xxx");
  await esteira.press("Escape");
  await expect(painel(page)).toBeVisible();
  await expect(lista.getByLabel("Nome do tipo Esteira / transportador")).toHaveValue("Esteira / transportador");

  // Renomear para nome repetido: aviso, nada muda.
  const imp = lista.getByLabel("Nome do tipo Impressora / etiquetadora");
  await imp.fill("reach truck");
  await imp.press("Enter");
  await expect(lista.getByRole("alert")).toContainText("Já existe");
  await imp.press("Escape");

  // Adicionar pela lista.
  await lista.getByLabel("Nome do novo tipo").fill("AGV");
  await lista.getByRole("button", { name: "Adicionar" }).click();
  await expect(select.locator("option", { hasText: /^AGV$/ })).toHaveCount(1);
  await page.waitForTimeout(200);
  await foto(page, "2-lista-de-tipos");

  // 3) Persistência após recarregar.
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  const salvo = await abrirRecurso(page);
  const sel2 = salvo.getByLabel("Tipo do equipamento");
  await expect(sel2.locator("option:checked")).toHaveText("Doca niveladora");
  await expect(sel2.locator("option", { hasText: /^Reach truck$/ })).toHaveCount(1);
  await expect(sel2.locator("option", { hasText: /^AGV$/ })).toHaveCount(1);
  await sel2.selectOption({ label: "AGV" });
  await expect(salvo.getByTestId("tipo-recurso-linha")).toHaveText("AGV");
  await page.waitForTimeout(200);
  await foto(page, "3-recarregado");

  // 4) Outro continua: texto livre pode virar opção da lista.
  await sel2.selectOption("outro");
  await page.keyboard.type("Sorter");
  await salvo.getByTestId("salvar-tipo-na-lista").click();
  await expect(sel2.locator("option:checked")).toHaveText("Sorter");
  await expect(salvo.getByTestId("tipo-personalizado")).toHaveCount(0);
  await page.waitForTimeout(200);
  await foto(page, "4-outro-salvo-na-lista");

  // 5) Excluir tipo em uso: confirma e o recurso vira Outro com o nome antigo (nada se perde).
  await salvo.getByTestId("abrir-gerenciar-tipos").click();
  const lista2 = salvo.getByTestId("gerenciar-tipos");
  await expect(lista2.getByTestId("linha-tipo").filter({ has: page.getByLabel("Nome do tipo Sorter") })).toContainText("1 em uso");
  await expect(lista2.getByRole("button", { name: /Excluir tipo Outro/ })).toHaveCount(0);
  await lista2.getByRole("button", { name: "Excluir tipo Sorter" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(sel2).toHaveValue("outro");
  await expect(salvo.getByTestId("tipo-personalizado")).toHaveValue("Sorter");
  // Excluir tipo sem uso: direto.
  await lista2.getByRole("button", { name: "Excluir tipo AGV" }).click();
  await expect(sel2.locator("option", { hasText: /^AGV$/ })).toHaveCount(0);
  await foto(page, "5-excluir-tipo");

  // Restaura o default renomeado e limpa os tipos de teste.
  const docaN = lista2.getByLabel("Nome do tipo Doca niveladora");
  await docaN.fill("Doca");
  await docaN.press("Enter");
  await lista2.getByRole("button", { name: "Excluir tipo Reach truck" }).click();
  await painel(page).getByRole("button", { name: `Excluir equipamento ${NOME}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(painel(page).getByTestId("item-recurso")).toHaveCount(antes);
  expect(erros).toEqual([]);
});
