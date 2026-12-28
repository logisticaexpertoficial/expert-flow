import { expect, test, type Page } from "@playwright/test";

// v0.6.1 — Celular (390×844, toque): navegação começa fechada e fecha por toque (X/fundo/Esc),
// Modelos não deixa a navegação por cima, card consolidado começa recolhido, painel da atividade
// vira folha inferior e a edição rápida (quadrados) cabe na tela. Capturas em .smoke/mobile-v060/.

const DIR = ".smoke/mobile-v060";
const foto = (page: Page, nome: string) => page.screenshot({ path: `${DIR}/${nome}.png` });

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    // Preferência vinda do computador: navegação aberta. No celular ela não pode valer.
    if (!sessionStorage.getItem("semeado")) {
      localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false }));
      sessionStorage.setItem("semeado", "1");
    }
  });
});

function vigiarErros(page: Page) {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  return erros;
}

const dentroDaTela = async (sel: ReturnType<Page["locator"]>) => {
  const b = (await sel.boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(-1);
  expect(b.x + b.width).toBeLessThanOrEqual(391);
  return b;
};

test("celular: navegação, cadastros, Modelos 80/20, card consolidado, painel e edição rápida", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.goto("/app");
  await page.getByRole("button", { name: "Mapa", exact: true }).tap();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(400);
  // Sem rolagem horizontal da página.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  // 1) Navegação começa fechada mesmo com preferência salva aberta.
  await expect(page.getByRole("complementary", { name: "Navegação" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mostrar navegação" })).toBeVisible();
  await foto(page, "m01-inicial");

  // Header: Gente | Recursos | Sistemas por toque; painel cobre a tela e fecha por X e por Esc.
  for (const eixo of ["Gente", "Equipamentos", "Sistemas"]) {
    // v0.7.0: atalhos no menu "Mais ações" (header em 1 linha) e alvos ≥ 44 px.
    await page.getByRole("button", { name: "Mais ações" }).tap();
    const atalho = page.getByRole("menuitem", { name: new RegExp(`^${eixo} \\(`) });
    const b = await dentroDaTela(atalho);
    expect(b.height).toBeGreaterThanOrEqual(44);
    await atalho.tap();
    const painel = page.locator(".painel-cadastro");
    await expect(painel).toBeVisible();
    await page.waitForTimeout(300); // animação de entrada (160ms)
    await dentroDaTela(painel);
    await foto(page, `m02-cadastro-${eixo.toLowerCase()}`);
    if (eixo === "Gente") {
      await page.keyboard.press("Escape");
    } else {
      await painel.getByRole("button", { name: /Fechar/ }).first().tap();
    }
    await expect(painel).toHaveCount(0);
  }

  // Navegação: abre por toque, fecha por X, por toque no fundo e por Esc.
  await page.getByRole("button", { name: "Mostrar navegação" }).tap();
  const nav = page.getByRole("complementary", { name: "Navegação" });
  await expect(nav).toBeVisible();
  expect((await nav.boundingBox())!.width).toBeLessThanOrEqual(390 * 0.86);
  await foto(page, "m03-nav-aberta");
  await nav.getByRole("button", { name: "Fechar navegação" }).tap();
  await expect(nav).toHaveCount(0);
  await page.getByRole("button", { name: "Mostrar navegação" }).tap();
  await expect(nav).toBeVisible();
  await page.mouse.click(370, 500); // fundo escurecido à direita da navegação
  await expect(nav).toHaveCount(0);
  await page.getByRole("button", { name: "Mostrar navegação" }).tap();
  await page.keyboard.press("Escape");
  await expect(nav).toHaveCount(0);

  // 2) Modelos 80/20: a navegação some ao abrir e não volta ao fechar.
  await page.getByRole("button", { name: "Mostrar navegação" }).tap();
  await nav.getByRole("button", { name: "Modelos por área" }).tap();
  const dlg = page.getByRole("dialog", { name: "Modelos por área" });
  await expect(dlg).toBeVisible();
  await expect(nav).toHaveCount(0);
  await dentroDaTela(dlg);
  await foto(page, "m04-modelos");
  const picking = dlg.getByTestId("modelo-picking");
  await picking.scrollIntoViewIfNeeded();
  await dentroDaTela(picking);
  await foto(page, "m05-modelos-picking");
  await picking.getByRole("button", { name: /^Criar em novo cliente:/ }).last().tap();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(dlg).toHaveCount(0);
  await expect(nav).toHaveCount(0);
  const atual = page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Atual", exact: true });
  await atual.tap();
  await page.getByRole("button", { name: "Mapa", exact: true }).tap();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(500);
  await foto(page, "m06-picking-aplicado");

  // 4) Card consolidado: recolhido (faixa R$/mês · h/mês), estreito; abre e recolhe por toque.
  const card = page.getByTestId("consolidado-fluxo");
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute("data-aberto", "nao");
  await expect(card.getByTestId("consolidado-total")).toContainText("/mês");
  const bc = await dentroDaTela(card);
  expect(bc.width).toBeLessThanOrEqual(180);
  expect(bc.height).toBeLessThanOrEqual(48);
  await card.getByRole("button", { name: /Processo consolidado/ }).tap();
  await expect(card).toHaveAttribute("data-aberto", "sim");
  const folhaCusto = page.getByTestId("consolidado-folha");
  await expect(folhaCusto.getByTestId("consolidado-gente")).toBeVisible();
  expect((await dentroDaTela(folhaCusto)).height).toBeLessThanOrEqual(844 * 0.62 + 1);
  await foto(page, "m07-consolidado-aberto");
  await card.getByRole("button", { name: /Processo consolidado/ }).tap();
  await expect(card).toHaveAttribute("data-aberto", "nao");

  // 3) Selecionar caixa: painel vira folha inferior; o desenho continua visível em cima.
  const no = page.locator(".react-flow__node-etapa").first();
  await no.tap();
  await page.waitForTimeout(700); // fora da janela de duplo toque
  const aside = page.getByRole("complementary", { name: "Painel lateral" });
  await expect(aside).toBeVisible();
  const ba = await dentroDaTela(aside);
  expect(ba.width).toBeGreaterThan(370);
  expect(ba.y).toBeGreaterThan(844 * 0.3); // ao menos ~30% de tela para o desenho
  const comp = page.getByTestId("composicao-caixa");
  await comp.scrollIntoViewIfNeeded();
  await expect(comp).toBeVisible();
  await comp.getByTestId("linha-recursos").getByRole("button", { expanded: false }).tap();
  await expect(comp.getByTestId("lista-recursos")).toBeVisible();
  // O teclado virtual não abre sozinho por cima da lista.
  await expect(comp.getByLabel("Buscar ou criar equipamento")).not.toBeFocused();
  await comp.getByTestId("linha-participam").getByRole("button", { expanded: false }).tap();
  await comp.getByRole("checkbox", { checked: false }).first().tap();
  await expect(comp.getByTestId("linha-participam").getByTestId("vinculo")).toHaveCount(1);
  await foto(page, "m08-folha-composicao");
  // Rolagem interna da folha.
  const rolou = await aside.evaluate((el) => { el.scrollTop = 99999; return el.scrollTop > 0 || el.scrollHeight <= el.clientHeight; });
  expect(rolou).toBe(true);
  await aside.getByRole("button", { name: "Fechar painel", exact: true }).tap();
  await expect(aside).toHaveCount(0);
  // A folha já traz a edição completa: não há segundo caminho para a mesma tarefa.
  await expect(page.getByTestId("abrir-edicao-rapida")).toHaveCount(0);

  // Recarregar no celular: navegação continua fechada.
  await page.reload();
  await page.getByRole("button", { name: "Mapa", exact: true }).tap();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Navegação" })).toHaveCount(0);
  expect(erros).toEqual([]);
});
