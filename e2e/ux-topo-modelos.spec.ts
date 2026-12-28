import { expect, test, type Page } from "@playwright/test";

// v0.5.4 — Times/Sistemas no topo (Gente/Equipamentos/Sistemas desde a v0.5.5) (contexto do cliente, funcionam com a navegação fechada) e
// redesenho do diálogo de Modelos (abas Prontos | Meus, grade de cartões, corpo com rolagem própria).
// Capturas em .smoke/ux-topo-modelos/ (fora do git).

const DIR = ".smoke/ux-topo-modelos";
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
  await page.goto("/app");
  if ((page.viewportSize()?.width ?? 0) <= 640) await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(300);
}

test("topo: Gente e Sistemas abrem o painel com a navegação fechada", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  await expect(page.getByRole("complementary", { name: "Navegação" })).toHaveCount(0);
  const times = page.getByTestId("topo-gente");
  const sistemas = page.getByTestId("topo-sistemas");
  await expect(times).toBeVisible();
  await expect(sistemas).toBeVisible();
  await expect(times).toHaveAccessibleName(/^Gente \(\d+ cargos?\)$/);
  await expect(times).toContainText("Gente");
  await expect(times).toHaveAttribute("aria-pressed", "false");
  // Ficam colados ao nome do cliente, dentro do cabeçalho.
  const h1 = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
  const t = (await times.boundingBox())!;
  expect(t.x - (h1.x + h1.width)).toBeLessThan(24);
  expect(Math.abs(t.y + t.height / 2 - (h1.y + h1.height / 2))).toBeLessThan(6);
  await foto(page, "1-header-times-sistemas");

  await times.click();
  await expect(painel(page)).toBeVisible();
  await expect(times).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("tab", { name: "Gente" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(250);
  await foto(page, "2-painel-times-via-topo");

  // Clicar em Sistemas no topo troca a seção sem fechar o painel.
  await sistemas.click();
  await expect(painel(page)).toBeVisible();
  await expect(sistemas).toHaveAttribute("aria-pressed", "true");
  await expect(times).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("tab", { name: "Sistemas" })).toHaveAttribute("aria-selected", "true");
  await page.waitForTimeout(250);
  await foto(page, "3-painel-sistemas-via-topo");
  // Clicar de novo fecha (alterna); Esc devolve o foco ao atalho.
  await sistemas.click();
  await expect(painel(page)).toHaveCount(0);
  await times.click();
  await page.keyboard.press("Escape");
  await expect(painel(page)).toHaveCount(0);
  await expect(times).toBeFocused();

  // Com a navegação aberta, o topo e a navegação mostram o mesmo estado.
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  const nav = page.getByRole("complementary", { name: "Navegação" });
  await times.click();
  await expect(nav.getByRole("button", { name: "Gente", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  expect(erros).toEqual([]);
});

test("topo no celular: cadastros no menu Mais ações, sem estourar a largura", async ({ page }) => {
  // v0.7.0: header do celular em 1 linha; Gente/Equipamentos/Sistemas vão para o menu "Mais ações".
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await abrir(page);
  await expect(page.getByTestId("topo-gente")).toBeHidden();
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(sobra).toBeLessThanOrEqual(0);
  await foto(page, "m1-header-celular");
  await page.getByRole("button", { name: "Mais ações" }).click();
  const times = page.getByTestId("menu-gente");
  await expect(times).toBeVisible();
  await times.click();
  await expect(painel(page)).toBeVisible();
  const box = (await painel(page).boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(388);
  await page.waitForTimeout(250);
  await foto(page, "m2-times-celular");
  await page.getByRole("button", { name: "Fechar cadastro" }).click();
  expect(erros).toEqual([]);
});

test("modelos: abas Prontos | Meus, grade de cartões, cabeçalho fixo e uma ação primária por cartão", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  await page.getByRole("button", { name: "Modelos por área" }).click();
  const dlg = page.getByRole("dialog", { name: "Modelos por área" });
  await expect(dlg).toBeVisible();
  // Largura útil e altura controlada.
  const caixa = (await dlg.boundingBox())!;
  expect(caixa.width).toBeGreaterThanOrEqual(840);
  expect(caixa.height).toBeLessThanOrEqual(900 * 0.85 + 1);
  // Sem modelos salvos, abre em Prontos.
  await expect(dlg.getByRole("tab", { name: /Prontos por área/ })).toHaveAttribute("aria-selected", "true");
  for (const id of ["recebimento", "armazenagem", "picking", "inventario", "expedicao", "pcp", "devolucoes", "armazem"])
    await expect(dlg.getByTestId(`modelo-${id}`)).toBeAttached();
  // v0.6.0: Essenciais 80/20 primeiro (grade de 2 colunas + cartão do pacote); depois "Mais modelos"
  // com o ciclo completo na linha inteira e Devoluções | PCP lado a lado.
  const ess = (await dlg.getByTestId("modelos-essenciais").boundingBox())!;
  const mais = (await dlg.getByTestId("modelos-mais").boundingBox())!;
  expect(ess.y).toBeLessThan(mais.y);
  const rec = (await dlg.getByTestId("modelo-recebimento").boundingBox())!;
  const armz = (await dlg.getByTestId("modelo-armazenagem").boundingBox())!;
  expect(Math.abs(rec.y - armz.y)).toBeLessThan(2);
  expect(armz.x).toBeGreaterThan(rec.x + rec.width - 1);
  await expect(dlg.getByTestId("modelo-pacote-essenciais")).toBeVisible();
  const pcp = (await dlg.getByTestId("modelo-pcp").boundingBox())!;
  const dev = (await dlg.getByTestId("modelo-devolucoes").boundingBox())!;
  const arm = (await dlg.getByTestId("modelo-armazem").boundingBox())!;
  expect(Math.abs(pcp.y - dev.y)).toBeLessThan(2);
  expect(arm.y).toBeLessThan(pcp.y);
  expect(arm.width).toBeGreaterThan(pcp.width * 1.8);
  await expect(dlg.getByTestId("modelo-picking").getByTestId("vinculos-modelo")).toContainText(/atividades · \d+ cargos · \d+ equipamentos? · \d+ sistemas?/);
  // Uma primária por cartão (azul sólido); a secundária é discreta.
  const primarias = await dlg.getByTestId("modelo-pcp").locator("button.bg-blue-600").count();
  expect(primarias).toBe(1);
  // Overlay sólido (canvas não "vaza").
  const fundo = await page.evaluate(() => getComputedStyle(document.querySelector("[role=dialog][aria-labelledby=titulo-modelos]")!.parentElement!).backgroundColor);
  expect(fundo).toMatch(/rgba\(\d+, \d+, \d+, 0\.6\)/);
  await foto(page, "4-modelos-prontos");

  // O cabeçalho (título + abas) fica no lugar quando o corpo rola.
  const titulo = dlg.getByRole("heading", { name: "Modelos por área" });
  const antes = (await titulo.boundingBox())!.y;
  await dlg.getByTestId("modelo-devolucoes").scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 600);
  expect(Math.abs((await titulo.boundingBox())!.y - antes)).toBeLessThan(1);

  // Meus: ações de pacote só aqui, estado vazio com caminho de volta.
  await dlg.getByRole("tab", { name: /Meus modelos/ }).click();
  await expect(dlg.getByTestId("meus-modelos")).toBeVisible();
  await expect(dlg.getByRole("button", { name: "Importar pacote" })).toBeVisible();
  await expect(dlg.getByRole("button", { name: "Exportar pacote" })).toBeVisible();
  await expect(dlg.getByTestId("modelo-pcp")).toHaveCount(0);
  await dlg.getByRole("button", { name: "Salvar o fluxo aberto como modelo" }).click();
  const nome = page.getByRole("dialog", { name: "Definir nome" });
  await nome.getByLabel("Nome", { exact: true }).fill("Modelo do topo");
  await nome.getByRole("button", { name: "Confirmar" }).click();
  await expect(dlg.getByTestId("modelo-usuario").filter({ hasText: "Modelo do topo" })).toBeVisible();
  await foto(page, "5-modelos-meus");
  await expect(dlg.getByRole("tab", { name: /Prontos por área/ })).toHaveAttribute("aria-selected", "false");

  // Fecha com Esc, abre de novo: com modelo salvo, a aba inicial é Meus. Backdrop fecha.
  await page.keyboard.press("Escape");
  await expect(dlg).toHaveCount(0);
  await page.getByRole("button", { name: "Modelos por área" }).click();
  await expect(dlg.getByRole("tab", { name: /Meus modelos/ })).toHaveAttribute("aria-selected", "true");
  await page.mouse.click(10, 10);
  await expect(dlg).toHaveCount(0);
  expect(erros).toEqual([]);
});

test("modelos no celular: 1 coluna, sem rolagem lateral", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await abrir(page);
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  await page.getByRole("button", { name: "Modelos por área" }).click();
  const dlg = page.getByRole("dialog", { name: "Modelos por área" });
  const dev = (await dlg.getByTestId("modelo-devolucoes").boundingBox())!;
  const pcp = (await dlg.getByTestId("modelo-pcp").boundingBox())!;
  expect(pcp.y).toBeGreaterThan(dev.y + dev.height - 1);
  const rec = (await dlg.getByTestId("modelo-recebimento").boundingBox())!;
  const armz = (await dlg.getByTestId("modelo-armazenagem").boundingBox())!;
  expect(armz.y).toBeGreaterThan(rec.y + rec.height - 1);
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(sobra).toBeLessThanOrEqual(0);
  await foto(page, "m3-modelos-celular");
  await dlg.getByRole("button", { name: "Fechar modelos" }).click();
  expect(erros).toEqual([]);
});
