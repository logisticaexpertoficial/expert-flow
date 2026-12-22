import { expect, test, type Locator, type Page } from "@playwright/test";

// v0.7.0 — nota 10. Celular (390×844, toque): header em 1 linha, alvos de toque ≥ 44 px, sem rolagem
// lateral, duplo toque não abre a edição rápida sem intenção (botão explícito na folha), paleta e lente
// recolhidas, menu "Mais ações", comparativo e relatório cabendo na tela. Desktop: o resumo de longe
// dos modelos não sobrepõe cards nem raias e a lista de fluxos conta atividades.
// Capturas em .smoke/v070-nota10/ (fora do git).

const DIR = ".smoke/v070-nota10";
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

/** Controles visíveis (na tela) dentro de `raiz` com menos de `min` px de largura ou altura. */
async function alvosPequenos(raiz: Locator, min = 44) {
  return raiz.evaluate((el, min) => {
    const vw = innerWidth, vh = innerHeight;
    return [...el.querySelectorAll("button, a[href], select, input:not([type=checkbox]):not([type=radio]), summary, [role=menuitem], [role=tab]")]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) return false;
        if (getComputedStyle(e).visibility === "hidden" || e.closest("[aria-hidden=true], .react-flow__node, .react-flow__edge, .react-flow__attribution")) return false;
        return r.width < min || r.height < min;
      })
      .map((e) => {
        const r = e.getBoundingClientRect();
        return `${(e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 30)} ${Math.round(r.width)}×${Math.round(r.height)}`;
      });
  }, min);
}

const semRolagemLateral = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

async function abrirModelo(page: Page, id: string, celular: boolean) {
  const tocar = (l: Locator) => (celular ? l.tap() : l.click());
  await tocar(page.getByRole("button", { name: "Mostrar navegação" }));
  await tocar(page.getByRole("button", { name: "Modelos por área" }));
  const dlg = page.getByRole("dialog", { name: "Modelos por área" });
  await expect(dlg).toBeVisible();
  const card = dlg.getByTestId(`modelo-${id}`);
  await card.scrollIntoViewIfNeeded();
  await tocar(card.getByRole("button", { name: /^Criar cópia:/ }).last());
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(dlg).toHaveCount(0);
  // Modelo com Proposto abre no comparativo.
  await tocar(page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Atual", exact: true }));
  if (await page.getByRole("complementary", { name: "Navegação" }).count()) await tocar(page.getByRole("button", { name: "Ocultar navegação" }));
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(400);
}

test.describe("celular 390×844 com toque", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

  test("header em 1 linha, alvos ≥ 44 px, paleta e lente recolhidas, menu Mais ações", async ({ page }) => {
    const erros = vigiarErros(page);
    await page.goto("/");
    await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
    await page.waitForTimeout(300);
    const header = page.locator("main > header");

    // Header compacto: 1 linha (≤ 52 px) com ☰ · fluxo · cenário · ⋯; sem cliente/atalhos/"Salvo" no topo.
    const hb = (await header.boundingBox())!;
    expect(hb.height).toBeLessThanOrEqual(52);
    for (const nome of ["Mostrar navegação", "Mais ações"]) {
      const b = (await page.getByRole("button", { name: nome }).boundingBox())!;
      expect(b.y + b.height / 2, nome).toBeLessThan(hb.y + hb.height);
    }
    const cenario = page.getByRole("group", { name: "Cenário e comparação" });
    await expect(cenario.getByRole("button", { name: "Atual × Proposto" })).toContainText("A × P");
    await expect(page.getByTestId("topo-gente")).toBeHidden();
    await expect(header.getByText("Salvo neste navegador")).toBeHidden();
    expect(await alvosPequenos(header)).toEqual([]);
    await semRolagemLateral(page);

    // Paleta: só "Atividade" e "Mais elementos"; o resto abre sob demanda.
    const paleta = page.getByRole("navigation", { name: "Elementos do fluxograma" });
    await expect(paleta.getByRole("button", { name: "Atividade" })).toBeVisible();
    await expect(paleta.getByRole("button", { name: "Início" })).toBeHidden();
    await expect(paleta.getByRole("button", { name: "Rascunho a partir de texto" })).toBeHidden();
    expect((await paleta.boundingBox())!.height).toBeLessThanOrEqual(120);
    expect(await alvosPequenos(paleta)).toEqual([]);
    await paleta.getByRole("button", { name: "Mais elementos" }).tap();
    await expect(paleta.getByRole("button", { name: "Início" })).toBeVisible();
    expect(await alvosPequenos(paleta)).toEqual([]);
    await foto(page, "m01-paleta-aberta");
    await paleta.getByRole("button", { name: "Menos elementos" }).tap();
    await expect(paleta.getByRole("button", { name: "Início" })).toBeHidden();

    // Lente "Ver como cargo": um ícone; abre o seletor e a legenda.
    await expect(page.getByRole("combobox", { name: "Ver como cargo" })).toBeHidden();
    await page.getByRole("button", { name: "Lente e legenda" }).tap();
    await expect(page.getByRole("combobox", { name: "Ver como cargo" })).toBeVisible();
    await page.getByRole("button", { name: "Lente e legenda" }).tap();
    await expect(page.getByRole("combobox", { name: "Ver como cargo" })).toBeHidden();

    // Card consolidado, enquadrar: alvos ≥ 44 px; zoom +/− ficam para a pinça.
    const card = page.getByTestId("consolidado-fluxo");
    expect(await alvosPequenos(card)).toEqual([]);
    await expect(page.getByRole("button", { name: "Ampliar" })).toBeHidden();
    const enq = (await page.getByRole("button", { name: "Enquadrar fluxo" }).boundingBox())!;
    expect(Math.min(enq.width, enq.height)).toBeGreaterThanOrEqual(44);
    await foto(page, "m02-canvas");

    // Menu Mais ações: cadastros, tabela, painel, entregar, proposto e salvamento — tudo ≥ 44 px.
    await page.getByRole("button", { name: "Mais ações" }).tap();
    const menu = page.getByRole("menu", { name: "Mais ações" });
    await expect(menu).toBeVisible();
    for (const n of [/^Gente \(/, /^Recursos \(/, /^Sistemas \(/, /Tabela/, /Painel do fluxo/, /Excluir proposto/])
      await expect(menu.getByRole("menuitem", { name: n })).toBeVisible();
    await expect(menu.getByRole("button", { name: "Entregar ao cliente" })).toBeVisible();
    await expect(menu.getByRole("status")).toContainText("Salvo neste navegador");
    expect(await alvosPequenos(menu)).toEqual([]);
    const bm = (await menu.boundingBox())!;
    expect(bm.x).toBeGreaterThanOrEqual(0);
    expect(bm.x + bm.width).toBeLessThanOrEqual(390);
    await foto(page, "m03-menu");
    // Gente pelo menu: painel de cadastro com abas e fechar ≥ 44 px.
    await menu.getByRole("menuitem", { name: /^Gente \(/ }).tap();
    const cad = page.locator(".painel-cadastro");
    await expect(cad).toBeVisible();
    await expect(menu).toHaveCount(0);
    await page.waitForTimeout(250);
    expect(await alvosPequenos(cad)).toEqual([]);
    await semRolagemLateral(page);
    await foto(page, "m04-gente");
    await cad.getByRole("button", { name: "Fechar cadastro" }).tap();
    await expect(cad).toHaveCount(0);
    // Esc e toque fora fecham o menu.
    await page.getByRole("button", { name: "Mais ações" }).tap();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await page.getByRole("button", { name: "Mais ações" }).tap();
    await page.mouse.click(200, 700);
    await expect(menu).toHaveCount(0);

    // Navegação aberta: itens ≥ 44 px.
    await page.getByRole("button", { name: "Mostrar navegação" }).tap();
    const nav = page.getByRole("complementary", { name: "Navegação" });
    await expect(nav).toBeVisible();
    expect(await alvosPequenos(nav)).toEqual([]);
    await nav.getByRole("button", { name: "Fechar navegação" }).tap();
    expect(erros).toEqual([]);
  });

  test("duplo toque rápido só seleciona; a edição rápida abre pelo botão da folha", async ({ page }) => {
    const erros = vigiarErros(page);
    await page.goto("/");
    await abrirModelo(page, "recebimento", true);
    // O enquadramento legível no celular pode deixar as próximas colunas fora da tela.
    const no = page.locator(".react-flow__node-etapa").first();
    const b = (await no.boundingBox())!;
    // Dois toques a 120 ms: antes (v0.6.1) abria a edição rápida sem querer.
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(120);
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(500);
    await expect(page.getByTestId("edicao-rapida")).toHaveCount(0);
    const folha = page.getByRole("complementary", { name: "Painel lateral" });
    await expect(folha).toBeVisible();
    expect(await alvosPequenos(folha)).toEqual([]);
    await foto(page, "m05-duplo-toque-so-seleciona");

    // Intenção explícita: botão "Edição rápida" na folha → 4 quadrados no card, folha some.
    await folha.getByTestId("abrir-edicao-rapida").tap();
    const ed = page.getByTestId("edicao-rapida");
    await expect(ed).toBeVisible();
    await expect(folha).toHaveCount(0);
    await page.waitForTimeout(500);
    for (const eixo of ["gente", "recursos", "sistemas", "modo"]) {
      const q = (await ed.getByTestId(`quadrado-rapido-${eixo}`).boundingBox())!;
      expect(Math.min(q.width, q.height), eixo).toBeGreaterThanOrEqual(44);
      expect(q.x + q.width).toBeLessThanOrEqual(391);
    }
    await ed.getByTestId("quadrado-rapido-gente").tap();
    const pg = ed.getByTestId("picker-rapido-gente");
    await expect(pg).toBeVisible();
    await expect(pg.getByTestId("nota-envolvidos").or(pg)).toBeVisible();
    expect(await alvosPequenos(ed)).toEqual([]);
    await foto(page, "m06-edicao-rapida-pelo-botao");
    await ed.getByRole("button", { name: "Concluir" }).tap();
    await expect(ed).toHaveCount(0);
    expect(erros).toEqual([]);
  });

  test("fluxos principais por toque: proposto pelo menu, comparativo e relatório cabem na tela", async ({ page }) => {
    const erros = vigiarErros(page);
    await page.goto("/");
    await abrirModelo(page, "picking", true);
    // Comparativo: as 3 colunas de valores (Atual, Proposto, Diferença) cabem em 390 px.
    await page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Atual × Proposto" }).tap();
    const economia = page.getByRole("columnheader", { name: "Diferença" }).first();
    await expect(economia).toBeVisible();
    const be = (await economia.boundingBox())!;
    expect(be.x + be.width).toBeLessThanOrEqual(390);
    await semRolagemLateral(page);
    await expect(page.getByText("Resultado líquido / ano (total: pessoas, sistemas e equipamentos)")).toBeVisible();
    await foto(page, "m07-comparativo");

    // Proposto: excluir e criar pelo menu.
    await page.getByRole("button", { name: "Mais ações" }).tap();
    await page.getByRole("menuitem", { name: /Excluir proposto/ }).tap();
    await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).tap();
    await expect(page.getByRole("group", { name: "Cenário e comparação" })).toBeHidden();
    await page.getByRole("button", { name: "Mais ações" }).tap();
    await page.getByRole("menuitem", { name: /Criar proposto/ }).tap();
    await page.getByTestId("criar-proposto-confirmar").tap(); // UX-30: confirma no diálogo
    await expect(page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Proposto", exact: true })).toHaveAttribute("aria-pressed", "true");

    // Entregar → relatório: manchete e botões dentro da tela, sem rolagem lateral.
    await page.getByRole("button", { name: "Mais ações" }).tap();
    await page.getByRole("button", { name: "Entregar ao cliente" }).tap();
    const rel = page.getByRole("link", { name: "Relatório para o cliente" });
    await expect(rel).toBeVisible();
    const br = (await rel.boundingBox())!;
    expect(br.x + br.width).toBeLessThanOrEqual(390);
    expect(br.height).toBeGreaterThanOrEqual(44);
    await foto(page, "m08-entregar");
    await rel.tap();
    await expect(page.getByRole("button", { name: "Imprimir / Salvar PDF" })).toBeVisible();
    await page.waitForTimeout(500);
    const manchete = page.getByTestId("capa-manchete");
    const bmc = (await manchete.boundingBox())!;
    const largura = await manchete.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
    expect(largura.sw).toBeLessThanOrEqual(largura.cw + 1);
    expect(bmc.x + bmc.width).toBeLessThanOrEqual(390);
    await semRolagemLateral(page);
    // Barra do relatório (Voltar / Imprimir): alvos ≥ 44 px.
    expect(await alvosPequenos(page.getByRole("button", { name: "Imprimir / Salvar PDF" }).locator(".."))).toEqual([]);
    await foto(page, "m09-relatorio");
    expect(erros).toEqual([]);
  });
});

test.describe("desktop 1440×900", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("modelo enquadrado: resumo de longe sem sobrepor cards nem raias; header de 1 linha; lista conta atividades", async ({ page }) => {
    const erros = vigiarErros(page);
    await page.goto("/");
    await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
    // Header do computador continua o mesmo: atalhos e "Salvo" no topo, sem menu do celular.
    await expect(page.getByTestId("topo-gente")).toBeVisible();
    await expect(page.getByRole("button", { name: "Mais ações", exact: true })).toBeHidden();
    expect((await page.locator("main > header").boundingBox())!.height).toBeLessThanOrEqual(48);

    for (const id of ["recebimento", "expedicao"]) {
      await abrirModelo(page, id, false);
      await page.getByRole("button", { name: "Enquadrar fluxo" }).click();
      await page.waitForTimeout(400);
      await expect(page.locator(".react-flow__node-etapa [data-lod]").first()).toHaveAttribute("data-lod", "distante");
      const caixas = await page.getByTestId("resumo-distante").evaluateAll((els) => els.map((e) => {
        const r = e.getBoundingClientRect();
        return { t: (e as HTMLElement).innerText.split("\n")[0], x: r.left, y: r.top, r: r.right, b: r.bottom };
      }));
      expect(caixas.length).toBeGreaterThan(3);
      for (let i = 0; i < caixas.length; i++)
        for (let j = i + 1; j < caixas.length; j++) {
          const a = caixas[i], b = caixas[j];
          const ix = Math.min(a.r, b.r) - Math.max(a.x, b.x);
          const iy = Math.min(a.b, b.b) - Math.max(a.y, b.y);
          expect(ix > 1 && iy > 1, `${id}: "${a.t}" sobrepõe "${b.t}"`).toBe(false);
        }
      // Cabeçalho das raias acima dos cards (não passa por baixo deles).
      const cabecalhos = await page.locator(".react-flow__node-raia [data-testid=rollup-raia]").evaluateAll((els) =>
        els.map((e) => { const r = e.parentElement!.getBoundingClientRect(); return { y: r.top, b: r.bottom, x: r.left, r: r.right }; }));
      for (const h of cabecalhos)
        for (const c of caixas) {
          const ix = Math.min(h.r, c.r) - Math.max(h.x, c.x);
          const iy = Math.min(h.b, c.b) - Math.max(h.y, c.y);
          expect(ix > 1 && iy > 1, `${id}: cabeçalho da raia sob "${c.t}"`).toBe(false);
        }
      await foto(page, `d01-lod-${id}`);
    }

    // Lista de fluxos: "N atividades" (só caixas com custo), não "etapas".
    await page.getByRole("button", { name: "Mostrar navegação" }).click();
    const nav = page.getByRole("complementary", { name: "Navegação" });
    const fluxo = nav.locator("div.rounded-md").filter({ has: page.getByRole("button", { name: "Expedição", exact: true }) });
    await expect(fluxo.getByText(/^6 atividades/)).toBeVisible();
    await expect(fluxo).toContainText(/Proposto: rascunho · economia/);
    await expect(nav.getByText(/etapas/)).toHaveCount(0);

    // Referência técnica discreta (dica) nos cartões dos Essenciais.
    await nav.getByRole("button", { name: "Modelos por área" }).click();
    const dlg = page.getByRole("dialog", { name: "Modelos por área" });
    await expect(dlg.getByTestId("referencia-modelo")).toHaveCount(5);
    await expect(dlg.getByTestId("modelo-picking").getByTestId("referencia-modelo")).toHaveAttribute("title", /Boas práticas de armazenagem — separar o produto/);
    await page.keyboard.press("Escape");
    expect(erros).toEqual([]);
  });

  test("duplo clique do mouse renomeia no card e o painel oferece edição rápida", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
    await page.locator(".react-flow__node-etapa").first().dblclick();
    await expect(page.getByRole("textbox", { name: "Nome da atividade no card" })).toBeFocused();
    await page.keyboard.press("Escape");
    await page.locator(".react-flow__node-etapa").first().click();
    await expect(page.getByRole("complementary", { name: "Painel lateral" })).toBeVisible();
    await expect(page.getByTestId("abrir-edicao-rapida")).toBeVisible();
  });
});
