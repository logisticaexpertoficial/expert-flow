import { expect, test, type Locator, type Page } from "@playwright/test";

// Caixa da atividade: linhas com o que está vinculado, lista no próprio lugar, busca e criação na hora.

const etapa = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);
const linha = (raiz: Locator, id: string) => raiz.getByTestId(`linha-${id}`);
const abrir = (raiz: Locator, id: string) => linha(raiz, id).getByRole("button", { expanded: false }).click();

function vigiar(page: Page) {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  return erros;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/app");
  await expect(etapa(page, "conferir")).toBeVisible();
  await page.waitForTimeout(300);
});

test("edição no card: vincula, mostra os nomes, mantém o custo e persiste no painel", async ({ page }) => {
  const erros = vigiar(page);
  const card = etapa(page, "conferir");
  await card.click();
  await page.getByTestId("abrir-edicao-rapida").click();
  const ed = page.getByTestId("edicao-rapida");
  await expect(linha(ed, "responsavel").getByTestId("vinculo")).toHaveText("Analista de faturamento");
  const custo = await ed.getByTestId("custo-edicao").innerText();

  await abrir(ed, "participam");
  const gerente = linha(ed, "participam").getByRole("checkbox", { name: /Gerente administrativo/ });
  await gerente.click();
  await expect(gerente).toHaveAttribute("aria-checked", "true");
  await expect(linha(ed, "participam").getByTestId("vinculo")).toHaveText("Gerente administrativo");
  await expect(ed.getByTestId("custo-edicao")).toHaveText(custo);

  // Abrir outra linha fecha a anterior.
  await abrir(ed, "sistemas");
  await expect(ed.getByTestId("lista-participam")).toHaveCount(0);
  await linha(ed, "sistemas").getByRole("checkbox", { name: /ERP/ }).click();
  await linha(ed, "sistemas").getByRole("checkbox", { name: /Robô/ }).click();
  await expect(linha(ed, "sistemas").getByTestId("vinculo")).toHaveCount(2);

  // A caixa inteira cabe na tela, mesmo com a lista aberta.
  await expect.poll(async () => {
    const b = (await ed.boundingBox())!;
    const q = (await page.locator(".react-flow").boundingBox())!;
    return b.y >= q.y && b.y + b.height <= q.y + q.height;
  }).toBe(true);

  // Esc fecha só a lista; o segundo Esc fecha a edição.
  await ed.getByLabel("Buscar ou criar sistema").press("Escape");
  await expect(ed.getByTestId("lista-sistemas")).toHaveCount(0);
  await expect(linha(ed, "sistemas").getByRole("button").first()).toBeFocused();
  await ed.getByRole("radio", { name: "Automática" }).click();
  await page.keyboard.press("Escape");
  await expect(ed).toHaveCount(0);

  await page.waitForTimeout(1000);
  await page.reload();
  await card.click();
  const caixa = page.getByTestId("composicao-caixa");
  await expect(caixa.getByTestId("resumo-composicao")).toHaveAttribute("aria-label", "2 cargos · 0 equipamentos · 2 sistemas");
  await expect(caixa.getByRole("radio", { name: "Automática" })).toHaveAttribute("aria-checked", "true");
  expect(erros).toEqual([]);
});

test("criar pelo nome: cadastra, vincula, pede o R$/h e um Desfazer volta tudo", async ({ page }) => {
  const erros = vigiar(page);
  await etapa(page, "conferir").click();
  await page.waitForTimeout(700);
  const caixa = page.getByTestId("composicao-caixa");
  const gente = page.getByTestId("topo-gente");
  await expect(gente).toHaveAccessibleName("Gente (3 cargos)");
  await abrir(caixa, "responsavel");
  const busca = caixa.getByLabel("Buscar ou criar cargo");
  // Nome que já existe não oferece criação, mesmo sem acento ou em minúscula.
  await busca.fill("analista de FATURAMENTO");
  await expect(caixa.getByRole("button", { name: /^Criar/ })).toHaveCount(0);
  await busca.fill("Auditor");
  await busca.press("Enter");
  await expect(linha(caixa, "responsavel").getByTestId("vinculo")).toHaveText("Auditor");
  await expect(gente).toHaveAccessibleName("Gente (4 cargos)");
  await expect(page.getByTestId("custo-atividade-mensal")).toHaveText(/Falta custo\/hora/i);

  await caixa.getByLabel("Custo/hora de Auditor (R$)").fill("60");
  await expect(caixa.getByTestId("falta-taxa")).toBeVisible(); // só grava ao terminar de digitar
  await page.keyboard.press("Enter");
  await expect(caixa.getByTestId("falta-taxa")).toHaveCount(0);
  await expect(page.getByTestId("custo-atividade-mensal")).toHaveText(/R\$\s6\.000,00/);

  await page.keyboard.press("Control+z");
  await expect(caixa.getByTestId("falta-taxa")).toBeVisible();
  await page.keyboard.press("Control+z");
  await expect(linha(caixa, "responsavel").getByTestId("vinculo")).toHaveText("Analista de faturamento");
  await expect(gente).toHaveAccessibleName("Gente (3 cargos)");
  expect(erros).toEqual([]);
});

test("teclado: setas percorrem a lista e Enter na busca nunca desfaz um vínculo", async ({ page }) => {
  await etapa(page, "receber").click();
  await page.waitForTimeout(700);
  const caixa = page.getByTestId("composicao-caixa");
  await abrir(caixa, "recursos");
  const busca = caixa.getByLabel("Buscar ou criar equipamento");
  await expect(busca).toBeFocused();
  await busca.fill("impressora");
  await busca.press("Enter");
  await expect(linha(caixa, "recursos").getByTestId("vinculo")).toHaveCount(1);
  await busca.press("ArrowDown");
  const opcao = linha(caixa, "recursos").getByRole("checkbox", { name: /Impressora de guias/ });
  await expect(opcao).toBeFocused();
  await page.keyboard.press("Space");
  await expect(linha(caixa, "recursos").getByTestId("vinculo")).toHaveCount(0);
  await caixa.getByRole("button", { name: "Abrir cadastro" }).click();
  await expect(page.getByRole("tab", { name: "Equipamentos" })).toHaveAttribute("aria-selected", "true");
});
