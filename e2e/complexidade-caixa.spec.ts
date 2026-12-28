import { expect, test, type Page } from "@playwright/test";

// v0.5.10 — Composição da caixa: ao selecionar a atividade, Gente · Recursos · Sistemas num bloco só,
// com resumo/complexidade no topo, vincular/remover sem sair da caixa e o mesmo trio no tooltip do canvas.
// Capturas em .smoke/complexidade-caixa/ (fora do git).

const DIR = ".smoke/complexidade-caixa";
const foto = (page: Page, nome: string) => page.screenshot({ path: `${DIR}/${nome}.png` });
const CAIXA = "Receber guias";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
});

async function selecionarCaixa(page: Page) {
  await page.locator(".react-flow__node-etapa").filter({ hasText: CAIXA }).click();
  // Um 2º clique em < LIMITE_DUPLO_CLIQUE_MS vale como duplo clique (edição rápida).
  await page.waitForTimeout(700);
  const bloco = page.getByTestId("composicao-caixa");
  await expect(bloco).toBeVisible();
  return bloco;
}

test("selecionar caixa → bloco consolidado; vincular/remover atualiza contagem, nível e tooltip", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/app");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(300);

  const bloco = await selecionarCaixa(page);
  const resumo = bloco.getByTestId("resumo-composicao");
  const nivel = bloco.getByTestId("resumo-composicao");
  // Exemplo: Recepcionista (responsável) + Impressora; nenhum sistema.
  await expect(resumo).toHaveAttribute("aria-label", "1 cargo · 1 equipamento · 0 sistemas");
  await expect(nivel).toHaveAttribute("aria-label", "1 cargo · 1 equipamento · 0 sistemas");
  await expect(bloco.getByTestId("linha-responsavel")).toContainText("Recepcionista");
  await expect(bloco.getByTestId("linha-recursos").getByTestId("vinculo")).toHaveCount(1);
  await expect(bloco.getByTestId("linha-sistemas").getByTestId("vinculo")).toHaveCount(0);
  await foto(page, "1-caixa-selecionada");

  const totalAntes = await page.getByTestId("custo-atividade-mensal").innerText();

  // Participam: informativo, não muda o custo da atividade.
  const gente = bloco.getByTestId("linha-participam");
  await gente.getByRole("button", { expanded: false }).click();
  await gente.getByRole("checkbox", { name: /Analista de faturamento/ }).click();
  await expect(gente.getByTestId("vinculo")).toHaveCount(1);
  await expect(resumo).toHaveAttribute("aria-label", "2 cargos · 1 equipamento · 0 sistemas");
  await expect(page.getByTestId("custo-atividade-mensal")).toHaveText(totalAntes);

  const sistemas = bloco.getByTestId("linha-sistemas");
  await sistemas.getByRole("button", { expanded: false }).click();
  await sistemas.getByRole("checkbox", { name: /ERP/ }).click();
  await sistemas.getByRole("checkbox", { name: /Robô de conferência/ }).click();
  await expect(sistemas.getByTestId("vinculo")).toHaveCount(2);
  await expect(resumo).toHaveAttribute("aria-label", "2 cargos · 1 equipamento · 2 sistemas");
  await expect(nivel).toHaveAttribute("aria-label", "2 cargos · 1 equipamento · 2 sistemas");
  await sistemas.getByRole("button", { expanded: true }).click();
  await page.waitForTimeout(250);
  await foto(page, "2-composicao-completa");
  await bloco.screenshot({ path: `${DIR}/3-bloco-composicao.png` });

  // Tooltip da caixa no canvas: o mesmo trio. A face continua limpa (envolvido não aparece nela).
  const no = page.locator(".react-flow__node-etapa").filter({ hasText: CAIXA });
  const titulo = no.getByTestId("titulo-caixa");
  await expect(titulo).toHaveAttribute("title", /2 cargos · 1 equipamento · 2 sistemas/);
  await expect(titulo).toHaveAttribute("title", /Gente: Recepcionista \(responsável\), Analista de faturamento/);
  await expect(titulo).toHaveAttribute("title", /Equipamentos: Impressora/);
  await expect(titulo).toHaveAttribute("title", /Sistemas: ERP, Robô de conferência/);
  await expect(no).not.toContainText("Analista de faturamento");

  // Remover pela lista, sem sair da caixa.
  await sistemas.getByRole("button", { expanded: false }).click();
  await sistemas.getByRole("checkbox", { name: /Robô de conferência/ }).click();
  await expect(resumo).toHaveAttribute("aria-label", "2 cargos · 1 equipamento · 1 sistema");
  await expect(nivel).toHaveAttribute("aria-label", "2 cargos · 1 equipamento · 1 sistema");

  // Promover o envolvido a responsável não duplica a pessoa.
  await bloco.getByTestId("linha-responsavel").getByRole("button", { expanded: false }).click();
  await bloco.getByRole("radio", { name: /Analista de faturamento/ }).click();
  await expect(gente.getByTestId("vinculo")).toHaveCount(0);
  await expect(resumo).toHaveAttribute("aria-label", "1 cargo · 1 equipamento · 1 sistema");

  // "Abrir cadastro" abre o cadastro ao lado, sem perder a caixa.
  await bloco.getByTestId("linha-recursos").getByRole("button", { expanded: false }).click();
  await bloco.getByTestId("linha-recursos").getByRole("button", { name: "Abrir cadastro" }).click();
  await expect(page.getByTestId("painel-cadastro")).toBeVisible();
  await foto(page, "4-gerenciar-recursos");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("painel-cadastro")).toHaveCount(0);

  // Persiste após recarregar.
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  const depois = await selecionarCaixa(page);
  await expect(depois.getByTestId("resumo-composicao")).toHaveAttribute("aria-label", "1 cargo · 1 equipamento · 1 sistema");
  await foto(page, "5-recarregado");

  expect(erros).toEqual([]);
});

test("caixa sem vínculos: as quatro linhas oferecem o próximo passo", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/app");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  const bloco = await selecionarCaixa(page);
  await bloco.getByTestId("linha-responsavel").getByRole("button", { expanded: false }).click();
  await bloco.getByRole("radio", { name: /Recepcionista/ }).click();
  await bloco.getByTestId("linha-recursos").getByRole("button", { expanded: false }).click();
  await bloco.getByRole("checkbox", { name: /Impressora/ }).click();
  await expect(bloco.getByTestId("resumo-composicao")).toHaveAttribute("aria-label", "0 cargos · 0 equipamentos · 0 sistemas");
  await expect(bloco.getByTestId("linha-responsavel")).toContainText("Escolher");
  for (const l of ["participam", "recursos", "sistemas"]) await expect(bloco.getByTestId(`linha-${l}`)).toContainText("Adicionar");
  await foto(page, "6-caixa-vazia");
});
