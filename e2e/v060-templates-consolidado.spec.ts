import { expect, test, type Page } from "@playwright/test";

// v0.6.0 — Essenciais de logística 80/20 (5 frentes + pacote), Gente com várias pessoas na edição
// rápida e card "Processo consolidado" no canto direito do desenho.
// Capturas em .smoke/v060-templates-consolidado/ (fora do git).

const DIR = ".smoke/v060-templates-consolidado";
const foto = (page: Page, nome: string) => page.screenshot({ path: `${DIR}/${nome}.png` });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
});

function vigiarErros(page: Page) {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  return erros;
}

async function abrirModelos(page: Page) {
  await page.goto("/");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  await page.getByRole("button", { name: "Modelos por área" }).click();
  const dlg = page.getByRole("dialog", { name: "Modelos por área" });
  await expect(dlg).toBeVisible();
  return dlg;
}

test("essenciais 80/20: 5 frentes pré-vinculadas + pacote; card consolidado; Gente com várias pessoas", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const dlg = await abrirModelos(page);

  // A) Seção Essenciais no topo, com as 5 frentes e o pacote.
  const ess = dlg.getByTestId("modelos-essenciais");
  await expect(ess).toContainText("Essenciais de logística");
  for (const id of ["recebimento", "armazenagem", "picking", "inventario", "expedicao"]) {
    const card = ess.getByTestId(`modelo-${id}`);
    await expect(card).toBeVisible();
    await expect(card.getByTestId("vinculos-modelo")).toContainText(/\d+ atividades · \d+ cargos · [1-9]\d* recursos? · [1-9]\d* sistemas?/);
  }
  await expect(ess.getByTestId("modelo-pacote-essenciais")).toContainText("As 5 frentes de uma vez");
  await foto(page, "1-modelos-essenciais");

  // Novo cliente com as 5 frentes: abre o 1º fluxo (Recebimento).
  await ess.getByTestId("modelo-pacote-essenciais").getByRole("button", { name: "Criar cópia: as 5 frentes" }).first().click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(dlg).toHaveCount(0);
  await expect(page.getByText("Armazém — Essenciais 80/20").first()).toBeVisible();
  await expect(page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Atual", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.getByRole("button", { name: "Ocultar navegação" }).click();
  await page.waitForTimeout(400);

  // C) Card consolidado no canto direito: total/mês, h/mês, ciclo e 3 parcelas; compara com o Proposto.
  const card = page.getByTestId("consolidado-fluxo");
  await expect(card).toBeVisible();
  await expect(card.getByTestId("consolidado-total")).toContainText("/mês");
  for (const t of ["consolidado-ciclo", "consolidado-gente", "consolidado-recursos", "consolidado-sistemas"])
    await expect(card.getByTestId(t)).toBeVisible();
  // No Atual o consolidado mostra só o custo atual; a economia fica no Proposto.
  await expect(card.getByTestId("consolidado-comparacao")).toHaveCount(0);
  await page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Proposto", exact: true }).click();
  await expect(card.getByTestId("consolidado-comparacao")).toContainText(/Economia vs\. cenário atual\s*↓\s*R\$/);
  await page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Atual", exact: true }).click();
  await expect(card.getByTestId("consolidado-comparacao")).toHaveCount(0);
  const caixa = (await card.boundingBox())!;
  expect(caixa.x + caixa.width).toBeGreaterThan(1440 - 80); // encostado à direita
  expect(caixa.width).toBeLessThan(260); // minimalista
  await foto(page, "2-card-consolidado");
  // Recolhe para uma linha e reabre.
  await card.getByRole("button", { name: /Processo consolidado/ }).click();
  await expect(card).toHaveAttribute("data-aberto", "nao");
  await expect(card.getByTestId("consolidado-gente")).toHaveCount(0);
  await card.screenshot({ path: `${DIR}/2b-card-recolhido.png` });
  await card.getByRole("button", { name: /Processo consolidado/ }).click();
  await expect(card).toHaveAttribute("data-aberto", "sim");

  // O card some quando o Painel do fluxo (mesmos números) está aberto.
  const mostrar = page.getByRole("button", { name: "Mostrar painel do fluxo" });
  if (await mostrar.isVisible()) {
    await mostrar.click();
    await expect(page.getByRole("heading", { name: "Painel do fluxo", exact: true })).toBeVisible();
    await expect(card).toHaveCount(0);
    await page.getByRole("button", { name: /Ocultar painel do fluxo|Fechar painel/ }).first().click();
    await expect(page.getByTestId("consolidado-fluxo")).toBeVisible();
  }

  // B) Edição rápida da conferência (r3): responsável + envolvido já vêm do modelo.
  const totalAntes = await page.getByTestId("consolidado-total").innerText();
  const no = page.locator('.react-flow__node[data-id="r3"]');
  await no.click();
  await page.getByTestId("abrir-edicao-rapida").click();
  const ed = page.getByTestId("edicao-rapida");
  await expect(ed).toBeVisible();
  await expect(card).toHaveCount(0); // atividade selecionada: o card não cobre o desenho
  const gente = ed.getByTestId("quadrado-rapido-gente");
  await expect(gente).toHaveAttribute("data-n", "2");
  await expect(ed.getByTestId("quadrado-rapido-recursos")).toHaveAttribute("data-n", "2");
  await gente.click();
  const picker = ed.getByTestId("picker-rapido-gente");
  await expect(picker).toContainText("Vários");
  await expect(picker.getByTestId("selo-responsavel")).toHaveCount(1);
  const marcados = picker.getByRole("checkbox", { checked: true });
  await expect(marcados).toHaveCount(2);
  // Marca mais uma pessoa: entra como envolvida, picker continua aberto, custo não muda.
  const livre = picker.getByRole("checkbox", { checked: false }).first();
  await livre.click();
  await expect(picker).toBeVisible();
  await expect(gente).toHaveAttribute("data-n", "3");
  await expect(picker.getByTestId("nota-envolvidos")).toContainText("não somam custo");
  await ed.screenshot({ path: `${DIR}/3-picker-gente-multi.png` });
  await foto(page, "3b-edicao-gente-multi");
  // Ao soltar a atividade o card volta, com o mesmo total; depois reabre a edição.
  await page.keyboard.press("Escape");
  await expect(ed).toHaveCount(0);
  await page.getByRole("button", { name: "Fechar painel" }).click();
  await expect(page.getByTestId("consolidado-total")).toHaveText(totalAntes);
  await no.click();
  await page.getByTestId("abrir-edicao-rapida").click();
  await gente.click();
  // ★ troca o responsável (aria-pressed marca o atual).
  await expect(picker.getByRole("button", { pressed: true })).toHaveCount(1);
  await picker.getByRole("button", { name: /^Tornar .* responsável$/ }).first().click();
  await expect(picker.getByTestId("selo-responsavel")).toHaveCount(1);
  await expect(gente).toHaveAttribute("data-n", "3");

  // Recursos: picker avisa que aceita vários.
  await ed.getByTestId("quadrado-rapido-recursos").click();
  await expect(ed.getByTestId("picker-rapido-recursos")).toContainText("Vários");
  await expect(ed.getByTestId("picker-rapido-recursos").getByRole("checkbox", { checked: true })).toHaveCount(2);
  await ed.screenshot({ path: `${DIR}/4-picker-recursos-multi.png` });
  await page.keyboard.press("Escape");
  expect(erros).toEqual([]);
});

test("card consolidado: no Proposto mostra a diferença vs. Atual", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const dlg = await abrirModelos(page);
  await dlg.getByTestId("modelo-picking").getByRole("button", { name: /^Criar cópia:/ }).last().click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(dlg).toHaveCount(0);
  await page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Proposto", exact: true }).click();
  const card = page.getByTestId("consolidado-fluxo");
  await expect(card).toBeVisible();
  await expect(card.getByTestId("consolidado-comparacao")).toContainText(/Economia vs\. cenário atual\s*↓\s*R\$/);
  await foto(page, "5-card-proposto");
});
