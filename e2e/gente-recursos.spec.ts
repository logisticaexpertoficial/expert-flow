import { expect, test, type Page } from "@playwright/test";

// v0.5.5 — Gente (antes "Times") + Recursos (equipamentos) + Sistemas no topo e na navegação.
// Capturas em .smoke/gente-recursos/ (fora do git).

const DIR = ".smoke/gente-recursos";
const foto = (page: Page, nome: string) => page.screenshot({ path: `${DIR}/${nome}.png` });
const painel = (page: Page) => page.getByTestId("painel-cadastro");

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
});

function vigiarErros(page: Page) {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  return erros;
}

async function abrir(page: Page) {
  await page.goto("/");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(300);
}

test("topo: Gente | Recursos | Sistemas com a navegação fechada, alterna e Esc devolve o foco", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  await expect(page.getByRole("complementary", { name: "Navegação" })).toHaveCount(0);
  const grupo = page.locator("[data-contexto-cliente]");
  await expect(grupo.getByRole("button")).toHaveText([/Gente/, /Recursos/, /Sistemas/]);
  const gente = page.getByTestId("topo-gente");
  const recursos = page.getByTestId("topo-recursos");
  const sistemas = page.getByTestId("topo-sistemas");
  await expect(gente).toHaveAccessibleName(/^Gente \(\d+ cargos?\)$/);
  await expect(recursos).toHaveAccessibleName(/^Recursos \(\d+ recursos?\)$/);
  await expect(sistemas).toHaveAccessibleName(/^Sistemas \(\d+ sistemas?\)$/);
  await foto(page, "1-header-desktop");

  await gente.click();
  await expect(page.getByRole("tab", { name: "Gente" })).toHaveAttribute("aria-selected", "true");
  await expect(painel(page).getByRole("list", { name: "Cargos do cliente" })).toBeVisible();
  await page.waitForTimeout(250);
  await foto(page, "2-painel-gente");

  await recursos.click();
  await expect(recursos).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("tab", { name: "Recursos" })).toHaveAttribute("aria-selected", "true");
  await expect(painel(page).getByTestId("item-recurso").first()).toBeVisible();
  await page.waitForTimeout(250);
  await foto(page, "3-painel-recursos");

  await sistemas.click();
  await expect(page.getByRole("tab", { name: "Sistemas" })).toHaveAttribute("aria-selected", "true");
  await page.waitForTimeout(250);
  await foto(page, "4-painel-sistemas");

  await sistemas.click();
  await expect(painel(page)).toHaveCount(0);
  await recursos.click();
  await page.keyboard.press("Escape");
  await expect(painel(page)).toHaveCount(0);
  await expect(recursos).toBeFocused();

  // A navegação usa os mesmos três atalhos.
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  const nav = page.getByRole("complementary", { name: "Navegação" });
  for (const nome of ["Gente", "Recursos", "Sistemas"]) await expect(nav.getByRole("button", { name: nome, exact: true })).toBeVisible();
  await recursos.click();
  await expect(nav.getByRole("button", { name: "Recursos", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  expect(erros).toEqual([]);
});

test("recursos: criar, vincular a uma atividade, persistir após recarregar e excluir desvinculando", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  const recursos = page.getByTestId("topo-recursos");
  const antes = Number((await recursos.getAttribute("aria-label"))!.match(/\((\d+)/)![1]);
  await recursos.click();
  await painel(page).getByRole("button", { name: "Adicionar recurso" }).first().click();
  const itens = painel(page).getByTestId("item-recurso");
  await expect(itens).toHaveCount(antes + 1);
  const novo = itens.last();
  await novo.getByLabel("Nome do recurso").fill("Empilhadeira retrátil");
  await novo.getByLabel("Tipo do recurso").selectOption("empilhadeira");
  await novo.getByLabel("Quantidade").fill("2");
  await novo.getByLabel("Quantidade").blur();
  await novo.getByRole("radio", { name: /Avançado: mensal ÷ horas/ }).click(); // UX-24: recurso novo começa em R$/hora
  await novo.getByLabel("Custo mensal por unidade (R$)").fill("6500");
  await novo.getByLabel("Custo mensal por unidade (R$)").blur();
  // v0.5.6: custo estimado = qtd × horas previstas × (mensal ÷ horas de referência 176 h).
  await novo.getByLabel("Horas previstas por unidade (h/mês)").fill("176");
  await novo.getByLabel("Horas previstas por unidade (h/mês)").blur();
  await novo.getByLabel("Notas do recurso").fill("locação");
  await expect(novo).toContainText("13.000");
  await expect(recursos).toHaveAccessibleName(`Recursos (${antes + 1} recursos)`);
  await page.waitForTimeout(250);
  await foto(page, "5-criar-recurso");
  await page.keyboard.press("Escape");
  await expect(painel(page)).toHaveCount(0);

  // Vincula na atividade pelo painel da etapa.
  await page.locator(".react-flow__node-etapa").first().click();
  // Um 2º clique no painel recém-aberto em < LIMITE_DUPLO_CLIQUE_MS vale como duplo clique (edição rápida).
  await page.waitForTimeout(700);
  const fs = page.getByTestId("recursos-etapa");
  await expect(fs).toBeVisible();
  await fs.getByRole("button", { name: "+ Recurso" }).click();
  await fs.getByRole("checkbox", { name: /Empilhadeira retrátil/ }).check();
  await page.waitForTimeout(250);
  await foto(page, "6-recurso-na-atividade");
  await expect(page.locator(".react-flow__node-etapa").first().locator("[title*='Recursos:']")).toHaveAttribute("title", /Empilhadeira retrátil \(2\)/);

  // Persistência (IndexedDB) após recarregar.
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.getByTestId("topo-recursos").click();
  const salvo = painel(page).getByTestId("item-recurso").last();
  await salvo.getByRole("button", { name: "Editar Empilhadeira retrátil" }).click();
  await expect(salvo.getByLabel("Nome do recurso")).toHaveValue("Empilhadeira retrátil");
  await expect(salvo.getByLabel("Tipo do recurso")).toHaveValue("empilhadeira");
  await expect(salvo).toContainText("Usado em 1 atividade");

  await salvo.getByRole("button", { name: "Excluir recurso Empilhadeira retrátil" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(painel(page).getByTestId("item-recurso")).toHaveCount(antes);
  expect(erros).toEqual([]);
});

test("topo no celular: Gente | Recursos | Sistemas no menu Mais ações (header em 1 linha), sem estourar", async ({ page }) => {
  // v0.7.0: no celular o header cabe em 1 linha; os atalhos saem do topo e vão para o menu "Mais ações".
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await abrir(page);
  for (const id of ["gente", "recursos", "sistemas"]) await expect(page.getByTestId(`topo-${id}`)).toBeHidden();
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(sobra).toBeLessThanOrEqual(0);
  await foto(page, "m1-header-celular");
  await page.getByRole("button", { name: "Mais ações" }).click();
  for (const id of ["gente", "recursos", "sistemas"]) await expect(page.getByTestId(`menu-${id}`)).toBeVisible();
  await page.getByTestId("menu-recursos").click();
  await expect(painel(page)).toBeVisible();
  await page.waitForTimeout(250);
  await foto(page, "m2-recursos-celular");
  expect(erros).toEqual([]);
});
