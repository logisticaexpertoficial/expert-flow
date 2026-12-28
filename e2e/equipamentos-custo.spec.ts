import { expect, test, type Locator, type Page } from "@playwright/test";

// v0.5.6 — Recursos/Equipamentos: dimensionamento e custo operacional.
// custo estimado = quantidade × horas previstas × R$/h (direto ou mensal ÷ horas de referência).
// Capturas em .smoke/equipamentos-custo/ (fora do git).

const DIR = ".smoke/equipamentos-custo";
const foto = (page: Page, nome: string) => page.screenshot({ path: `${DIR}/${nome}.png` });
const painel = (page: Page) => page.getByTestId("painel-cadastro");
const NOME = "Empilhadeira elétrica";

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
  await page.goto("/app");
  if ((page.viewportSize()?.width ?? 0) <= 640) await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(300);
}

/** "R$ 12.345,67" → 12345.67 */
function brl(texto: string): number {
  const m = texto.match(/-?[\d.]+,\d{2}/);
  if (!m) throw new Error(`sem valor em R$: ${texto}`);
  return Number(m[0].replace(/\./g, "").replace(",", "."));
}

async function preencher(item: Locator, rotulo: string, valor: string) {
  const campo = item.getByLabel(rotulo, { exact: true });
  await campo.fill(valor);
  await campo.blur();
}

async function novoEquipamento(page: Page) {
  if (!(await painel(page).isVisible())) {
    // v0.7.0: no celular os atalhos do topo moram no menu "Mais ações".
    if (await page.getByTestId("topo-recursos").isVisible()) await page.getByTestId("topo-recursos").click();
    else {
      await page.getByRole("button", { name: "Mais ações" }).click();
      await page.getByTestId("menu-recursos").click();
    }
  }
  const itens = painel(page).getByTestId("item-recurso");
  const antes = await itens.count();
  await painel(page).getByRole("button", { name: "Adicionar equipamento" }).first().click();
  await expect(itens).toHaveCount(antes + 1);
  const novo = itens.last();
  await novo.getByLabel("Nome do equipamento").fill(NOME);
  await novo.getByLabel("Tipo do equipamento").selectOption("empilhadeira");
  await preencher(novo, "Quantidade", "2");
  // UX-24: recurso novo começa em "R$ por hora"; estes testes exercitam o modo avançado (mensal ÷ horas).
  await novo.getByRole("radio", { name: /Avançado: mensal ÷ horas/ }).click();
  return { itens, novo, antes };
}

test("equipamentos: horas previstas × referência, R$/h direto, avisos, duplicar e total do painel", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  await page.getByTestId("topo-recursos").click();
  const totalAntes = brl((await painel(page).getByTestId("total-equipamentos").innerText()));
  const { itens, novo, antes } = await novoEquipamento(page);

  // Sem horas previstas: pendente, R$ 0 (nunca NaN).
  await expect(novo.getByTestId("formula-recurso")).toContainText("custo estimado R$ 0 até completar");
  await expect(novo.getByTestId("custo-recurso")).toHaveText(/R\$\s0,00/);

  // Modo mensal ÷ horas de referência (padrão): 2 × 150 h × (6.500 ÷ 176) = 11.079,55.
  await preencher(novo, "Horas previstas por unidade (h/mês)", "150");
  await preencher(novo, "Custo mensal por unidade (R$)", "6500");
  await expect(novo.getByLabel("Horas de referência (h/mês)", { exact: true })).toHaveValue("176");
  await expect(novo.getByTestId("custo-hora-derivado")).toContainText("36,93");
  await expect(novo.getByTestId("custo-hora-derivado")).toContainText(/85,2\d?% da referência/);
  await expect(novo.getByTestId("custo-recurso")).toHaveText(/11\.079,55/);
  await expect(novo.getByTestId("formula-recurso")).toContainText("2 un. × 150 h");
  await expect(novo.getByTestId("conta-recurso")).toContainText("derivado");
  await page.waitForTimeout(250);
  await foto(page, "2-form-horas-previstas-vs-referencia");

  // Referência 0: aviso, sem divisão por zero, custo R$ 0.
  await preencher(novo, "Horas de referência (h/mês)", "0");
  await expect(novo.getByTestId("aviso-referencia")).toBeVisible();
  await expect(novo.getByTestId("custo-recurso")).toHaveText(/R\$\s0,00/);
  await expect(painel(page)).not.toContainText("NaN");
  await page.waitForTimeout(150);
  await foto(page, "2b-aviso-referencia-zero");
  await preencher(novo, "Horas de referência (h/mês)", "176");
  await expect(novo.getByTestId("aviso-referencia")).toHaveCount(0);

  // Troca para R$/h direto: pré-preenche o valor derivado; 2 × 150 h × R$ 40 = 12.000.
  await novo.getByRole("radio", { name: "R$ por hora" }).click();
  await expect(novo.getByLabel("Custo por hora (R$)", { exact: true })).not.toHaveValue("");
  await preencher(novo, "Custo por hora (R$)", "40");
  await expect(novo.getByTestId("custo-recurso")).toHaveText(/12\.000,00/);
  await expect(novo.getByTestId("formula-recurso")).toContainText("144.000,00");

  // Duplicar: "Cópia de …" logo abaixo, todos os campos copiados, editor aberto.
  await novo.getByRole("button", { name: `Duplicar equipamento ${NOME}` }).click();
  await expect(itens).toHaveCount(antes + 2);
  const copia = itens.nth(antes + 1);
  await expect(copia.getByLabel("Nome do equipamento")).toHaveValue(`Cópia de ${NOME}`);
  await expect(copia.getByLabel("Tipo do equipamento")).toHaveValue("empilhadeira");
  await expect(copia.getByLabel("Quantidade", { exact: true })).toHaveValue("2");
  await expect(copia.getByLabel("Horas previstas por unidade (h/mês)", { exact: true })).toHaveValue("150");
  await expect(copia.getByRole("radio", { name: "R$ por hora" })).toHaveAttribute("aria-checked", "true");
  await expect(copia.getByTestId("custo-recurso")).toHaveText(/12\.000,00/);
  await page.waitForTimeout(250);
  await foto(page, "3-duplicar");

  // Editar a cópia não altera o original.
  await preencher(copia, "Quantidade", "1");
  await expect(copia.getByTestId("custo-recurso")).toHaveText(/6\.000,00/);
  await expect(itens.nth(antes).getByTestId("custo-recurso")).toHaveText(/12\.000,00/);

  // Total do painel = antes + 12.000 + 6.000 (soma de todos os equipamentos cadastrados).
  const total = painel(page).getByTestId("total-equipamentos");
  await expect.poll(async () => brl(await total.innerText())).toBeCloseTo(totalAntes + 18000, 2);
  await expect(painel(page).getByTestId("aviso-sem-vinculo")).toBeVisible();

  // Lista compacta com custos (fecha os editores).
  // v0.5.7: com um só recurso o editor abre sozinho; fecha todos os editores abertos.
  for (let n = (await itens.count()) - 1; n >= 0; n--) {
    const fechar = itens.nth(n).getByRole("button", { name: /^Fechar / });
    if (await fechar.count()) await fechar.click();
  }
  await expect(painel(page).getByTestId("editor-recurso")).toHaveCount(0);
  await page.waitForTimeout(250);
  await foto(page, "1-lista-com-custos");

  // Excluir a cópia.
  await itens.nth(antes + 1).getByRole("button", { name: `Editar Cópia de ${NOME}` }).click();
  await itens.nth(antes + 1).getByRole("button", { name: `Excluir equipamento Cópia de ${NOME}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(itens).toHaveCount(antes + 1);
  await expect.poll(async () => brl(await total.innerText())).toBeCloseTo(totalAntes + 12000, 2);
  expect(erros).toEqual([]);
});

test("equipamentos: vinculado à atividade entra 1× no total do fluxo, sem mexer no custo da atividade", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  const { novo } = await novoEquipamento(page);
  await preencher(novo, "Horas previstas por unidade (h/mês)", "150");
  await novo.getByRole("radio", { name: "R$ por hora" }).click();
  await preencher(novo, "Custo por hora (R$)", "40");
  await expect(novo.getByTestId("custo-recurso")).toHaveText(/12\.000,00/);
  await page.keyboard.press("Escape");
  await expect(painel(page)).toHaveCount(0);

  const totalFluxo = page.getByRole("region", { name: "Custo total mensal" });
  const mostrar = page.getByRole("button", { name: "Mostrar painel do fluxo" });
  if (await mostrar.isVisible()) await mostrar.click();
  await expect(totalFluxo).toBeVisible();
  const antes = brl(await totalFluxo.innerText());

  // Vincula nas duas primeiras atividades: o custo conta uma vez só.
  const nos = page.locator(".react-flow__node-etapa");
  for (const i of [0, 1]) {
    await nos.nth(i).click();
    await page.waitForTimeout(700);
    const fs = page.getByTestId("linha-recursos");
    await expect(fs).toBeVisible();
    const custoAtividade = await page.getByTestId("custo-atividade-mensal").innerText();
    await fs.getByRole("button", { expanded: false }).click();
    await fs.getByRole("checkbox", { name: new RegExp(NOME.replace(/[[\]]/g, "\\$&")) }).click();
    await expect(page.getByTestId("nota-equipamentos-etapa")).toBeVisible();
    // O custo da atividade (pessoas + uso) não muda.
    await expect(page.getByTestId("custo-atividade-mensal")).toHaveText(custoAtividade);
    await page.getByRole("button", { name: "← Painel do fluxo" }).click();
  }
  await expect(nos.first().locator("[title*='Equipamentos:']")).toHaveAttribute("title", /Empilhadeira elétrica \(2\) ≈ R\$\s12\.000,00\/mês/);

  await expect(page.getByRole("heading", { name: "Painel do fluxo", exact: true })).toBeVisible();
  await expect.poll(async () => brl(await totalFluxo.innerText())).toBeCloseTo(antes + 12000, 2);
  await totalFluxo.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await foto(page, "4a-total-do-fluxo");
  await page.getByText("Pessoas, sistemas, equipamentos e indicadores", { exact: true }).click();
  const lista = page.getByTestId("equipamentos-fluxo");
  await expect(lista).toContainText(NOME);
  await expect(lista).toContainText("12.000,00");
  await lista.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await foto(page, "4-total-consolidado");
  expect(erros).toEqual([]);
});

test("equipamentos no celular: lista e editor sem estourar a largura", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await abrir(page);
  const { novo } = await novoEquipamento(page);
  await preencher(novo, "Horas previstas por unidade (h/mês)", "150");
  await preencher(novo, "Custo mensal por unidade (R$)", "6500");
  await expect(novo.getByTestId("custo-recurso")).toHaveText(/11\.079,55/);
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(sobra).toBeLessThanOrEqual(0);
  const larg = await painel(page).evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(larg).toBeLessThanOrEqual(0);
  await page.waitForTimeout(250);
  await foto(page, "5-mobile-editor");
  await novo.getByRole("button", { name: `Fechar ${NOME}` }).click();
  await page.waitForTimeout(200);
  await foto(page, "5-mobile-lista");
  expect(erros).toEqual([]);
});

// v0.5.7 — bug "não consegui editar os recursos": o item já cadastrado precisa mostrar "Editar" e
// aceitar edição por teclado de verdade (não só fill), persistindo após recarregar.
test("equipamentos: editar recurso já cadastrado (affordance visível, teclado, persistência, duplicar e excluir na linha)", async ({ page }) => {
  const erros = vigiarErros(page);
  const DIR_FIX = ".smoke/fix-editar-recursos";
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  await page.getByTestId("topo-recursos").click();
  const itens = painel(page).getByTestId("item-recurso");
  await expect(itens).toHaveCount(1);
  const item = itens.first();
  // Um só recurso: editor já aberto, sem clique escondido.
  await expect(item.getByTestId("editor-recurso")).toBeVisible();
  await page.screenshot({ path: `${DIR_FIX}/1-recurso-unico-editor-aberto.png` });

  // Fecha e confere a affordance: pílula "Editar" visível + duplicar/excluir na linha.
  await item.getByRole("button", { name: "Concluir" }).click();
  await expect(item.getByTestId("editor-recurso")).toHaveCount(0);
  await expect(item.getByTestId("pilula-editar")).toHaveText("Editar");
  await expect(item.getByTestId("pilula-editar")).toBeVisible();
  await expect(item.getByRole("button", { name: /^Duplicar equipamento / })).toBeVisible();
  await expect(item.getByRole("button", { name: /^Excluir equipamento / })).toBeVisible();
  await page.screenshot({ path: `${DIR_FIX}/2-lista-com-editar-visivel.png` });

  // Abre pelo texto "Editar" e edita digitando.
  await item.getByTestId("pilula-editar").click();
  await expect(item.getByTestId("editor-recurso")).toBeVisible();
  const digitar = async (rotulo: string, valor: string) => {
    await item.getByLabel(rotulo, { exact: true }).click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type(valor);
    await page.keyboard.press("Tab");
  };
  await digitar("Nome do equipamento", "Impressora térmica editada");
  await item.getByLabel("Tipo do equipamento").selectOption("coletor");
  await digitar("Quantidade", "3");
  await digitar("Horas previstas por unidade (h/mês)", "100");
  await digitar("Custo mensal por unidade (R$)", "176");
  // 3 × 100 h × (176 ÷ 176) = R$ 300,00
  await expect(item.getByTestId("custo-recurso")).toHaveText(/300,00/);
  await item.getByRole("radio", { name: "R$ por hora" }).click();
  await digitar("Custo por hora (R$)", "2,5");
  // 3 × 100 h × R$ 2,50 = R$ 750,00
  await expect(item.getByTestId("custo-recurso")).toHaveText(/750,00/);
  await digitar("Notas do equipamento", "editado pelo teclado");
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${DIR_FIX}/3-editando-campos.png` });

  // Persistência após recarregar.
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.getByTestId("topo-recursos").click();
  const salvo = painel(page).getByTestId("item-recurso").first();
  await expect(salvo.getByLabel("Nome do equipamento")).toHaveValue("Impressora térmica editada");
  await expect(salvo.getByLabel("Tipo do equipamento")).toHaveValue("coletor");
  await expect(salvo.getByLabel("Quantidade", { exact: true })).toHaveValue("3");
  await expect(salvo.getByLabel("Custo por hora (R$)", { exact: true })).toHaveValue("2,50");
  await expect(salvo.getByLabel("Notas do equipamento")).toHaveValue("editado pelo teclado");
  await expect(salvo.getByTestId("custo-recurso")).toHaveText(/750,00/);
  await page.screenshot({ path: `${DIR_FIX}/4-persistido-apos-recarregar.png` });

  // Duplicar e excluir direto na linha (sem abrir o editor).
  await salvo.getByRole("button", { name: "Concluir" }).click();
  await salvo.getByRole("button", { name: "Duplicar equipamento Impressora térmica editada" }).click();
  await expect(itens).toHaveCount(2);
  const copia = itens.nth(1);
  await expect(copia.getByLabel("Nome do equipamento")).toHaveValue("Cópia de Impressora térmica editada");
  await copia.getByRole("button", { name: "Concluir" }).click();
  await page.screenshot({ path: `${DIR_FIX}/5-duplicado-na-linha.png` });
  await copia.getByRole("button", { name: "Excluir equipamento Cópia de Impressora térmica editada" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(itens).toHaveCount(1);
  expect(erros).toEqual([]);
});
