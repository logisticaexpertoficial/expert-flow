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

const dentroDaTela = async (page: Page, sel: ReturnType<Page["locator"]>) => {
  const b = (await sel.boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(-1);
  expect(b.x + b.width).toBeLessThanOrEqual(391);
  return b;
};

test("celular: navegação, cadastros, Modelos 80/20, card consolidado, painel e edição rápida", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.goto("/");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(400);
  // Sem rolagem horizontal da página.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  // 1) Navegação começa fechada mesmo com preferência salva aberta.
  await expect(page.getByRole("complementary", { name: "Navegação" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mostrar navegação" })).toBeVisible();
  await foto(page, "m01-inicial");

  // Header: Gente | Recursos | Sistemas por toque; painel cobre a tela e fecha por X e por Esc.
  for (const eixo of ["Gente", "Recursos", "Sistemas"]) {
    // v0.7.0: atalhos no menu "Mais ações" (header em 1 linha) e alvos ≥ 44 px.
    await page.getByRole("button", { name: "Mais ações" }).tap();
    const atalho = page.getByRole("menuitem", { name: new RegExp(`^${eixo} \\(`) });
    const b = await dentroDaTela(page, atalho);
    expect(b.height).toBeGreaterThanOrEqual(44);
    await atalho.tap();
    const painel = page.locator(".painel-cadastro");
    await expect(painel).toBeVisible();
    await page.waitForTimeout(300); // animação de entrada (160ms)
    await dentroDaTela(page, painel);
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
  await dentroDaTela(page, dlg);
  await foto(page, "m04-modelos");
  const picking = dlg.getByTestId("modelo-picking");
  await picking.scrollIntoViewIfNeeded();
  await dentroDaTela(page, picking);
  await foto(page, "m05-modelos-picking");
  await picking.getByRole("button", { name: /^Criar cópia:/ }).last().tap();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(dlg).toHaveCount(0);
  await expect(nav).toHaveCount(0);
  const atual = page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Atual", exact: true });
  await atual.tap();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(500);
  await foto(page, "m06-picking-aplicado");

  // 4) Card consolidado: recolhido (faixa R$/mês · h/mês), estreito; abre e recolhe por toque.
  const card = page.getByTestId("consolidado-fluxo");
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute("data-aberto", "nao");
  await expect(card.getByTestId("consolidado-total")).toContainText("/mês");
  const bc = await dentroDaTela(page, card);
  expect(bc.width).toBeLessThanOrEqual(180);
  expect(bc.height).toBeLessThanOrEqual(80);
  await card.getByRole("button", { name: /Processo consolidado/ }).tap();
  await expect(card).toHaveAttribute("data-aberto", "sim");
  await expect(card.getByTestId("consolidado-gente")).toBeVisible();
  await foto(page, "m07-consolidado-aberto");
  await card.getByRole("button", { name: /Processo consolidado/ }).tap();
  await expect(card).toHaveAttribute("data-aberto", "nao");

  // 3) Selecionar caixa: painel vira folha inferior; o desenho continua visível em cima.
  const no = page.locator(".react-flow__node-etapa").first();
  await no.tap();
  await page.waitForTimeout(700); // fora da janela de duplo toque
  const aside = page.getByRole("complementary", { name: "Painel lateral" });
  await expect(aside).toBeVisible();
  const ba = await dentroDaTela(page, aside);
  expect(ba.width).toBeGreaterThan(370);
  expect(ba.y).toBeGreaterThan(844 * 0.3); // ao menos ~30% de tela para o desenho
  const comp = page.getByTestId("composicao-caixa");
  await comp.scrollIntoViewIfNeeded();
  await expect(comp).toBeVisible();
  // B3: sem quadrados no topo — "+ Recurso" abre o seletor do eixo.
  await comp.getByTestId("recursos-etapa").getByRole("button", { name: "+ Recurso" }).tap();
  await expect(comp.getByTestId("recursos-etapa")).toHaveAttribute("data-ativo", "sim");
  await foto(page, "m08-folha-composicao");
  // Rolagem interna da folha.
  const rolou = await aside.evaluate((el) => { el.scrollTop = 99999; return el.scrollTop > 0 || el.scrollHeight <= el.clientHeight; });
  expect(rolou).toBe(true);
  await aside.getByRole("button", { name: "Fechar painel", exact: true }).tap();
  await expect(aside).toHaveCount(0);
  await no.tap();
  await expect(aside).toBeVisible();
  await page.waitForTimeout(700); // fora da proteção contra segundo toque na folha recém-aberta
  // No celular a intenção de editar é explícita na folha, sem duplo clique de mouse
  // numa coluna que pode estar fora da tela no enquadramento legível.
  await aside.getByTestId("abrir-edicao-rapida").tap();
  await expect(aside).toHaveCount(0);

  // Edição rápida: 4 quadrados na tela, pickers usáveis por toque.
  const ed = page.getByTestId("edicao-rapida");
  await expect(ed).toBeVisible();
  await page.waitForTimeout(500); // o desenho se ajusta para o popover caber
  await dentroDaTela(page, ed);
  for (const eixo of ["gente", "recursos", "sistemas", "modo"]) {
    const q = ed.getByTestId(`quadrado-rapido-${eixo}`);
    const bq = await dentroDaTela(page, q);
    expect(bq.width).toBeGreaterThanOrEqual(40);
  }
  await foto(page, "m09-edicao-rapida");
  await ed.getByTestId("quadrado-rapido-gente").tap();
  const pg = ed.getByTestId("picker-rapido-gente");
  await expect(pg).toBeVisible();
  const n0 = Number(await ed.getByTestId("quadrado-rapido-gente").getAttribute("data-n"));
  await pg.getByRole("checkbox", { checked: false }).first().tap();
  await expect(ed.getByTestId("quadrado-rapido-gente")).toHaveAttribute("data-n", String(n0 + 1));
  await foto(page, "m10-picker-gente");
  await ed.getByTestId("quadrado-rapido-recursos").tap();
  await expect(ed.getByTestId("picker-rapido-recursos")).toBeVisible();
  await ed.getByTestId("quadrado-rapido-modo").tap();
  const pm = ed.getByTestId("picker-rapido-modo");
  await expect(pm.getByRole("radio")).toHaveCount(4);
  await foto(page, "m11-picker-modo");
  await page.keyboard.press("Escape");
  await expect(ed).toHaveCount(0);

  // Recarregar no celular: navegação continua fechada.
  await page.reload();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Navegação" })).toHaveCount(0);
  expect(erros).toEqual([]);
});
