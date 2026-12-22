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
  await page.goto("/");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(300);

  const bloco = await selecionarCaixa(page);
  const resumo = bloco.getByTestId("resumo-composicao");
  const nivel = bloco.getByTestId("resumo-composicao");
  // Exemplo: Recepcionista (responsável) + Impressora; nenhum sistema.
  await expect(resumo).toHaveAttribute("aria-label", "1 cargo · 1 recurso · 0 sistemas");
  await expect(nivel).toHaveAttribute("aria-label", "1 cargo · 1 recurso · 0 sistemas");
  await expect(bloco.getByTestId("eixo-gente")).toContainText("Recepcionista");
  await expect(bloco.getByTestId("recursos-etapa").getByTestId("vinculo")).toHaveCount(1);
  await expect(bloco.getByTestId("sistemas-etapa").getByTestId("vinculo")).toHaveCount(0);
  // Resumo vem antes do modo de execução (leitura imediata no topo do painel).
  const yBloco = (await bloco.boundingBox())!.y;
  const yModo = (await bloco.getByTestId("avancado-atividade").locator("summary").boundingBox())!.y;
  expect(yBloco).toBeLessThan(yModo);
  await foto(page, "1-caixa-selecionada");

  const totalAntes = await page.getByTestId("custo-atividade-mensal").innerText();

  // Gente: + envolvido (informativo, não muda o custo da atividade).
  // B5: envolvidos ficam em "Avançado" (recolhido), com indicador quando houver.
  const gente = bloco.getByTestId("eixo-gente");
  const avancado = bloco.getByTestId("avancado-atividade");
  await expect(avancado).not.toHaveAttribute("open", "");
  await avancado.locator("summary").click();
  await avancado.getByRole("button", { name: "+ Envolvido" }).click();
  await avancado.getByRole("checkbox", { name: /Analista de faturamento/ }).check();
  await expect(avancado.getByTestId("envolvidos-etapa").getByTestId("vinculo")).toHaveCount(1);
  await expect(avancado.getByTestId("avancado-indicador")).toHaveText("1 envolvido");
  await expect(resumo).toHaveAttribute("aria-label", "2 cargos · 1 recurso · 0 sistemas");
  await expect(page.getByTestId("custo-atividade-mensal")).toHaveText(totalAntes);

  // Sistemas: "+ Sistema" abre a lista do eixo (B3).
  const sistemas = bloco.getByTestId("sistemas-etapa");
  await sistemas.getByRole("button", { name: "+ Sistema" }).click();
  await sistemas.getByRole("checkbox", { name: /ERP/ }).check();
  await sistemas.getByRole("checkbox", { name: /Robô de conferência/ }).check();
  await expect(sistemas.getByTestId("vinculo")).toHaveCount(2);
  await expect(resumo).toHaveAttribute("aria-label", "2 cargos · 1 recurso · 2 sistemas");
  await expect(nivel).toHaveAttribute("aria-label", "2 cargos · 1 recurso · 2 sistemas");
  await sistemas.getByRole("button", { name: "Fechar lista" }).click();
  await page.waitForTimeout(250);
  await foto(page, "2-composicao-completa");
  await bloco.screenshot({ path: `${DIR}/3-bloco-composicao.png` });

  // Tooltip da caixa no canvas: o mesmo trio. A face continua limpa (envolvido não aparece nela).
  const no = page.locator(".react-flow__node-etapa").filter({ hasText: CAIXA });
  const titulo = no.getByTestId("titulo-caixa");
  await expect(titulo).toHaveAttribute("title", /2 cargos · 1 recurso · 2 sistemas/);
  await expect(titulo).toHaveAttribute("title", /Gente: Recepcionista \(responsável\), Analista de faturamento/);
  await expect(titulo).toHaveAttribute("title", /Recursos: Impressora/);
  await expect(titulo).toHaveAttribute("title", /Sistemas: ERP, Robô de conferência/);
  await expect(no).not.toContainText("Analista de faturamento");

  // Remover pelo chip (×), sem sair da caixa.
  await sistemas.getByRole("button", { name: "Remover vínculo Robô de conferência" }).click();
  await expect(resumo).toHaveAttribute("aria-label", "2 cargos · 1 recurso · 1 sistema");
  await expect(nivel).toHaveAttribute("aria-label", "2 cargos · 1 recurso · 1 sistema");

  // Promover o envolvido a responsável não duplica a pessoa.
  await gente.getByLabel("Cargo", { exact: true }).selectOption({ label: "Analista de faturamento (R$ 80,00/h)" });
  await expect(avancado.getByTestId("envolvidos-etapa").getByTestId("vinculo")).toHaveCount(0);
  await expect(resumo).toHaveAttribute("aria-label", "1 cargo · 1 recurso · 1 sistema");

  // "Gerenciar →" (rodapé do seletor) abre o cadastro ao lado, sem perder a caixa.
  await bloco.getByTestId("recursos-etapa").getByRole("button", { name: "+ Recurso" }).click();
  await bloco.getByTestId("recursos-etapa").getByRole("button", { name: "Gerenciar recursos →" }).click();
  await expect(page.getByTestId("painel-cadastro")).toBeVisible();
  await foto(page, "4-gerenciar-recursos");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("painel-cadastro")).toHaveCount(0);

  // Persiste após recarregar.
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  const depois = await selecionarCaixa(page);
  await expect(depois.getByTestId("resumo-composicao")).toHaveAttribute("aria-label", "1 cargo · 1 recurso · 1 sistema");
  await foto(page, "5-recarregado");

  expect(erros).toEqual([]);
});

test("caixa sem vínculos: zero nos três eixos e atalhos de cadastro visíveis", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  const bloco = await selecionarCaixa(page);
  const gente = bloco.getByTestId("eixo-gente");
  await gente.getByLabel("Cargo", { exact: true }).selectOption({ label: "— sem cargo —" });
  await bloco.getByTestId("recursos-etapa").getByRole("button", { name: /^Remover vínculo/ }).click();
  await expect(bloco.getByTestId("resumo-composicao")).toHaveAttribute("aria-label", "0 cargos · 0 recursos · 0 sistemas");
  await expect(bloco.getByTestId("resumo-composicao")).toHaveAttribute("aria-label", "0 cargos · 0 recursos · 0 sistemas");
  // B3: vazio = "+ Item"; "Gerenciar →" no rodapé do seletor.
  await expect(bloco.getByTestId("recursos-etapa").getByRole("button", { name: "+ Recurso" })).toBeVisible();
  await bloco.getByTestId("sistemas-etapa").getByRole("button", { name: "+ Sistema" }).click();
  await expect(bloco.getByRole("button", { name: "Gerenciar sistemas →" })).toBeVisible();
  await bloco.getByTestId("avancado-atividade").locator("summary").click();
  await bloco.getByTestId("avancado-atividade").getByRole("button", { name: "+ Envolvido" }).click();
  await expect(bloco.getByRole("button", { name: "Gerenciar cargos →" })).toBeVisible();
  await foto(page, "6-caixa-vazia");
});
