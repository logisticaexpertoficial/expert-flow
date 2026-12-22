import { expect, test, type Page } from "@playwright/test";
import { LIMIAR_DISTANTE } from "../src/lib/lod";

// F1 UX: chrome progressivo (canvas ≥ 70%, 9 controles persistentes), tabela, lente de cargo,
// edição rápida persistente, LOD, pan por trackpad, ranking com subprocessos e relatório.
// Capturas em .smoke/f1/ (fora do git). Sem preferência salva: navegação e painel recolhidos.

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
});

const foto = (page: Page, nome: string, fullPage = false) => page.screenshot({ path: `.smoke/f1/${nome}.png`, fullPage });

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

async function viewport(page: Page) {
  return page.locator(".react-flow__viewport").evaluate((el) => {
    const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
    return { x: m.e, y: m.f, zoom: m.a };
  });
}

/** Área do canvas (.react-flow) / área da viewport e controles visíveis fora do canvas. */
async function medir(page: Page) {
  return page.evaluate(() => {
    const rf = document.querySelector(".react-flow")!.getBoundingClientRect();
    const visivel = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && (el as HTMLElement).offsetParent !== null;
    };
    const controles = [...document.querySelectorAll("button, a[href], select, input:not([type=hidden]), summary, [role=button]")]
      .filter(visivel)
      .filter((el) => !el.closest(".react-flow, .react-flow__panel"))
      // Gente/Recursos/Sistemas no topo são contexto do cliente (v0.5.4+), medidos à parte.
      .filter((el) => !el.closest("[data-contexto-cliente]"))
      .map((el) => el.getAttribute("aria-label") || (el as HTMLElement).innerText.trim());
    const contexto = [...document.querySelectorAll("[data-contexto-cliente] button")].filter(visivel).length;
    return { razao: (rf.width * rf.height) / (innerWidth * innerHeight), controles, contexto };
  });
}

const etapa = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);

test("B1: chrome recolhido — canvas ≥ 70% da viewport e 9 controles persistentes; painel sob demanda e persistido", async ({ page }) => {
  const erros = vigiarErros(page);
  const medicoes: Record<string, unknown> = {};
  for (const [w, h] of [
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await abrir(page);
    await expect(page.getByRole("button", { name: "Exportar tudo (JSON)" })).toHaveCount(0);
    await expect(page.getByRole("complementary", { name: "Painel lateral" })).toHaveCount(0);
    // O aviso eventual é dispensável; o limite continua igual após dispensá-lo.
    const dispensar = page.getByRole("button", { name: "Dispensar aviso", exact: true });
    if (await dispensar.isVisible()) await dispensar.click();
    const m = await medir(page);
    medicoes[`${w}x${h}`] = m;
    console.log(`MEDICAO ${w}x${h}: canvas ${(m.razao * 100).toFixed(1)}% · ${m.controles.length} controles: ${m.controles.join(" | ")}`);
    expect(m.razao).toBeGreaterThanOrEqual(0.7);
    expect(m.controles).toHaveLength(9);
    expect(m.controles).toContainEqual(expect.stringMatching(/^Sugestões \(\d+\)$/));
    expect(m.controles).not.toContain("Estado do Proposto");
    expect(m.controles).toContain("Clínica Exemplo");
    expect(m.contexto).toBe(3);
    await foto(page, `1-canvas-${w}x${h}-paineis-fechados`);
  }

  // Abre sob demanda: botão do painel; persiste após recarregar; atalho ] fecha.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Mostrar painel do fluxo" }).click();
  await expect(page.getByTestId("ranking-custo")).toBeVisible();
  await foto(page, "2-painel-aberto-1440x900");
  await page.reload();
  await expect(page.getByTestId("ranking-custo")).toBeVisible();
  await page.locator(".react-flow__pane").click({ position: { x: 300, y: 300 } });
  await page.keyboard.press("]");
  await expect(page.getByTestId("ranking-custo")).toHaveCount(0);

  // Seleção de nó abre o painel da atividade; fechar volta ao canvas cheio.
  await etapa(page, "conferir").click();
  await expect(page.getByLabel("Nome do elemento")).toHaveValue("Conferir guias");
  await page.getByRole("button", { name: "Fechar painel" }).click();
  await expect(page.getByRole("complementary", { name: "Painel lateral" })).toHaveCount(0);

  // Navegação (clientes, fluxos, cadastros) sob demanda pelo menu e pelo atalho [.
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  await expect(page.getByRole("button", { name: "Gente", exact: true })).toBeVisible();
  await expect(page.getByTitle("Novo fluxo")).toBeVisible();
  await page.locator(".react-flow__pane").click({ position: { x: 300, y: 300 } });
  await page.keyboard.press("[");
  await expect(page.getByRole("button", { name: "Gente", exact: true })).toHaveCount(0);
  expect(erros).toEqual([]);
});

test("B1: painel aberto por seleção não esconde o nó — desloca só o necessário, sem fugir quando já visível", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  const rf = page.locator(".react-flow");
  const no = etapa(page, "aprovar");
  const consolidado = page.getByTestId("consolidado-fluxo");
  await expect(consolidado).toBeVisible();

  // Leva "Aprovar lote" para a faixa direita que o painel vai cobrir (ainda inteiro na tela).
  const area0 = (await rf.boundingBox())!;
  const nb0 = (await no.boundingBox())!;
  const alvoDireita = area0.x + area0.width - 120;
  await page.mouse.move(area0.x + area0.width / 2, area0.y + area0.height / 2);
  await page.mouse.wheel(nb0.x + nb0.width - alvoDireita + 0.5, 0); // trackpad: move sem zoom
  await page.waitForTimeout(200);
  const nb1 = (await no.boundingBox())!;
  expect(nb1.x + nb1.width).toBeLessThan(area0.x + area0.width);
  expect(nb1.x + nb1.width).toBeGreaterThan(area0.x + area0.width - 320); // ficaria sob o painel
  const antes = await viewport(page);

  await no.click({ position: { x: 20, y: 20 } });
  await expect(page.getByRole("complementary", { name: "Painel lateral" })).toBeVisible();
  await expect(consolidado).toBeHidden();
  await page.waitForTimeout(500);
  const area1 = (await rf.boundingBox())!;
  const nb2 = (await no.boundingBox())!;
  // Visível inteiro na área que sobrou, com folga, e deslocou só o necessário (não recentralizou).
  expect(nb2.x + nb2.width).toBeLessThanOrEqual(area1.x + area1.width - 20);
  expect(nb2.x).toBeGreaterThanOrEqual(area1.x);
  const depois = await viewport(page);
  const dx = depois.x - antes.x;
  expect(dx).toBeLessThan(0);
  expect(Math.abs(dx)).toBeLessThanOrEqual(320);
  expect(Math.abs(nb2.x + nb2.width - (area1.x + area1.width - 24))).toBeLessThan(3);
  expect(depois.zoom).toBeCloseTo(antes.zoom, 5);
  expect(depois.y).toBeCloseTo(antes.y, 1);
  await foto(page, "2-painel-por-selecao-no-visivel");

  // Já visível: selecionar outro nó não move a visão.
  await etapa(page, "conferir").click({ position: { x: 20, y: 20 } });
  await expect(page.getByLabel("Nome do elemento")).toHaveValue("Conferir guias");
  await page.waitForTimeout(400);
  const fixo = await viewport(page);
  expect(fixo.x).toBeCloseTo(depois.x, 1);
  expect(fixo.y).toBeCloseTo(depois.y, 1);
  expect(erros).toEqual([]);
});

test("B3: tabela com filtros e ordenação; seleção preservada e centralizada ao voltar ao canvas", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  await page.getByRole("button", { name: "Tabela", exact: true }).click();
  const tabela = page.getByTestId("tabela-fluxo");
  const linhas = tabela.locator("tbody tr[data-id]");
  await expect(linhas).toHaveCount(4);
  await expect(tabela.locator("thead")).toContainText("Modo");
  await expect(tabela.locator("thead")).toContainText("Responsável");
  await expect(tabela.locator("thead")).toContainText("Sistema");
  await expect(tabela.locator("thead")).toContainText("h/mês");
  await expect(tabela.locator("thead")).toContainText("R$/mês");
  await expect(tabela.locator("thead")).toContainText("Diferença");

  // Ordenação padrão: R$/mês decrescente; clicar inverte.
  await expect(linhas.first()).toHaveAttribute("data-id", "conferir");
  await tabela.getByRole("button", { name: "R$/mês" }).click();
  await expect(linhas.first()).toHaveAttribute("data-id", "aprovar");
  await tabela.getByRole("button", { name: "Atividade" }).click();
  await expect(linhas.first()).toHaveAttribute("data-id", "receber");

  // Filtros: texto (sem acento), modo, cargo, só com gap.
  await page.getByLabel("Buscar atividade, cargo ou sistema").fill("lancar");
  await expect(linhas).toHaveCount(1);
  await page.getByLabel("Buscar atividade, cargo ou sistema").fill("");
  await page.getByLabel("Filtrar por modo").selectOption({ label: "Híbrida" });
  await expect(linhas).toHaveCount(2);
  await page.getByLabel("Filtrar por modo").selectOption("");
  await page.getByLabel("Filtrar por cargo").selectOption({ label: "Analista de faturamento" });
  await expect(linhas).toHaveCount(2);
  await page.getByLabel("Filtrar por cargo").selectOption("");
  await page.getByLabel("Só com diferença").check();
  await expect(linhas).toHaveCount(2);
  await expect(tabela.locator('tr[data-id="conferir"]')).toContainText("sai no Proposto");
  await foto(page, "3-tabela-filtro-gap");
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(linhas).toHaveCount(4);

  // Selecionar linha → seleciona o nó; voltar ao canvas mantém seleção e centraliza.
  await tabela.locator('tr[data-id="lancar"]').click();
  await expect(tabela.locator('tr[data-id="lancar"]')).toHaveAttribute("aria-selected", "true");
  await expect(page.getByLabel("Nome do elemento")).toHaveValue("Lançar no ERP");
  await foto(page, "3-tabela");
  await page.getByRole("button", { name: "Tabela", exact: true }).click();
  const no = etapa(page, "lancar");
  await expect(no).toHaveClass(/selected/);
  await page.waitForTimeout(300);
  const nb = (await no.boundingBox())!;
  const pb = (await page.locator(".react-flow__pane").boundingBox())!;
  expect(Math.abs(nb.x + nb.width / 2 - (pb.x + pb.width / 2))).toBeLessThan(40);
  expect(Math.abs(nb.y + nb.height / 2 - (pb.y + pb.height / 2))).toBeLessThan(40);
  await expect(page.getByLabel("Nome do elemento")).toHaveValue("Lançar no ERP");
  await foto(page, "3-tabela-volta-canvas-selecionado");
  expect(erros).toEqual([]);
});

test("B4/B5: lente de cargo destaca e esmaece; coloração condicional com legenda sob demanda", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);

  // B5: marcas sutis sem abrir painel (Atual: conferir sai no Proposto, lançar é alterada; oportunidade).
  await expect(etapa(page, "conferir").locator("[data-presenca]")).toHaveAttribute("data-presenca", "so-atual");
  await expect(etapa(page, "lancar").locator("[data-presenca]")).toHaveAttribute("data-presenca", "alterada");
  await expect(etapa(page, "receber").locator("[data-presenca]")).toHaveAttribute("data-presenca", "igual");
  await expect(page.locator('[data-oportunidade="sim"]').first()).toBeVisible();
  await expect(etapa(page, "conferir").getByRole("img", { name: "Só no Atual" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Legenda do desenho" })).toHaveCount(0);
  await page.getByRole("button", { name: "Legenda", exact: true }).click();
  const legenda = page.getByRole("region", { name: "Legenda do desenho" });
  await expect(legenda).toContainText("Só no Atual");
  await expect(legenda).toContainText("Falta dado de custo");
  await expect(legenda).toContainText("Oportunidade");
  await expect(legenda).toContainText("Automática");
  await foto(page, "4-legenda-coloracao");
  await page.getByRole("button", { name: "Legenda", exact: true }).click();

  // No Proposto, a atividade nova recebe a marca "Só no Proposto".
  await page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Proposto", exact: true }).click();
  await expect(etapa(page, "excecoes").locator("[data-presenca]")).toHaveAttribute("data-presenca", "so-proposto");
  await page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Atual", exact: true }).click();

  // B4: lente.
  await page.getByLabel("Ver como cargo").selectOption({ label: "Analista de faturamento" });
  for (const id of ["conferir", "lancar"]) await expect(etapa(page, id).locator("[data-foco]")).toHaveAttribute("data-foco", "destaque");
  for (const id of ["receber", "aprovar"]) await expect(etapa(page, id).locator("[data-foco]")).toHaveAttribute("data-foco", "esmaecido");
  await expect
    .poll(async () => Number(await etapa(page, "receber").locator("[data-foco]").evaluate((el) => getComputedStyle(el).opacity)))
    .toBeLessThan(0.5);
  await expect(page.getByTestId("resumo-lente")).toContainText("2 atividades");
  await foto(page, "5-lente-cargo");
  await page.getByRole("button", { name: "Limpar lente de cargo" }).click();
  for (const id of ["conferir", "lancar", "receber", "aprovar"])
    await expect(etapa(page, id).locator("[data-foco]")).toHaveAttribute("data-foco", "normal");
  expect(erros).toEqual([]);
});

test("B6: edição rápida no card (tempo, frequência, cargo e modo nos quadrados) grava e persiste após recarregar", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  const card = etapa(page, "receber");
  // A6: no card o valor é arredondado ("R$ 2.333"); o valor completo fica no tooltip.
  await expect(card.getByTestId("badge-custo")).toContainText("R$ 2.333/mês");
  await expect(card.getByTestId("badge-custo")).toHaveAttribute("title", /R\$\s2\.333,33/);
  await card.click();
  await page.getByTestId("abrir-edicao-rapida").click();
  const ed = page.getByTestId("edicao-rapida");
  await expect(ed).toBeVisible();
  // Sem o painel lateral completo: a edição acontece no próprio card.
  await expect(page.getByRole("complementary", { name: "Painel lateral" })).toHaveCount(0);
  await ed.getByLabel("Tempo (min)").fill("20");
  await ed.getByLabel("Vezes / mês").fill("500");
  await expect(card.getByTestId("badge-custo")).toHaveAttribute("title", /R\$\s5\.833,33/);
  // v0.5.12: modo de execução é o 4º quadrado; clicar abre os 4 modos.
  await ed.getByTestId("quadrado-rapido-modo").click();
  await ed.getByTestId("picker-rapido-modo").getByRole("radio", { name: /Híbrida/ }).click();
  await expect(card.locator("[data-modo]")).toHaveAttribute("data-modo", "hibrida");
  await expect(ed.getByTestId("quadrado-rapido-modo")).toHaveAttribute("data-modo", "hibrida");
  await ed.getByTestId("quadrado-rapido-gente").click();
  // v0.6.0: Gente aceita várias pessoas — marcar inclui como envolvido; ★ torna responsável (define o R$/h).
  await ed.getByTestId("picker-rapido-gente").getByRole("checkbox", { name: /Analista de faturamento/ }).click();
  await ed.getByTestId("picker-rapido-gente").getByRole("button", { name: /Tornar .*Analista de faturamento responsável/ }).click();
  await expect(card.getByTestId("badge-custo")).toHaveAttribute("title", /R\$\s13\.333,33/);
  // v0.5.11: R$/h vem do cargo em Gente e não é editável na edição rápida.
  await expect(ed.getByLabel("Custo/hora (R$)")).toHaveCount(0);
  await expect(ed.getByTestId("taxa-edicao")).toHaveText("R$ 80,00");
  await foto(page, "6-edicao-rapida");
  await ed.getByRole("button", { name: "Concluir" }).click();
  await expect(ed).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: /^Salvo neste navegador$/ })).toHaveText("Salvo neste navegador");
  await page.waitForTimeout(800);

  await page.reload();
  await expect(card).toBeVisible();
  await expect(card.locator("[data-modo]")).toHaveAttribute("data-modo", "hibrida");
  await expect(card.getByTestId("badge-custo")).toHaveAttribute("title", /R\$\s13\.333,33/);
  await expect(card).toContainText("Analista de faturamento");
  // Esc também fecha.
  await card.click();
  await page.getByTestId("abrir-edicao-rapida").click();
  await expect(page.getByTestId("edicao-rapida")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("edicao-rapida")).toHaveCount(0);
  expect(erros).toEqual([]);
});

test("B2/A3: LOD no zoom mínimo mostra título e R$/mês; trackpad move, roda dá zoom; dica de pan visível", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  await expect(page.getByTestId("dica-pan")).toContainText("Espaço + arrastar para mover");
  // Exemplo (988 px de largura) em 1440 × 900 com a navegação recolhida abre em 100%, acima de LIMIAR_DISTANTE: card completo.
  expect((await viewport(page)).zoom).toBeGreaterThanOrEqual(LIMIAR_DISTANTE);
  for (const n of await page.locator(".react-flow__node-etapa [data-lod]").all()) await expect(n).toHaveAttribute("data-lod", "completo");

  // A3: dois dedos no trackpad (deltaX/fração) = mover, sem mudar o zoom.
  const pb = (await page.locator(".react-flow__pane").boundingBox())!;
  await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2);
  const antes = await viewport(page);
  await page.mouse.wheel(60, 30);
  await page.waitForTimeout(200);
  const depois = await viewport(page);
  expect(depois.zoom).toBeCloseTo(antes.zoom, 5);
  expect(depois.x).toBeCloseTo(antes.x - 60, 0);
  expect(depois.y).toBeCloseTo(antes.y - 30, 0);
  // Roda do mouse = zoom (como no F0).
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(250);
  expect((await viewport(page)).zoom).toBeLessThan(depois.zoom);

  // B2: até o zoom mínimo.
  for (let i = 0; i < 12; i++) {
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(300);
  const zoomMin = (await viewport(page)).zoom;
  expect(zoomMin).toBeLessThanOrEqual(0.2501);
  const cards = page.locator(".react-flow__node-etapa");
  const esperados: Record<string, string> = {
    receber: "Receber guias",
    conferir: "Conferir guias",
    lancar: "Lançar no ERP",
    aprovar: "Aprovar lote",
  };
  for (const [id, nome] of Object.entries(esperados)) {
    const c = etapa(page, id);
    await expect(c.locator("[data-lod]")).toHaveAttribute("data-lod", "distante");
    // Título inteiro (sem corte por line-clamp) e nome completo no tooltip.
    const titulo = c.getByTestId("titulo-distante");
    await expect(titulo).toHaveText(nome);
    const dim = await titulo.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight, sw: el.scrollWidth, cw: el.clientWidth }));
    expect(dim.sh, `${nome}: ${JSON.stringify(dim)}`).toBeLessThanOrEqual(dim.ch + 1);
    expect(dim.sw, `${nome}: ${JSON.stringify(dim)}`).toBeLessThanOrEqual(dim.cw + 1);
    await expect(c.getByTestId("resumo-distante")).toHaveAttribute("title", new RegExp(`^${nome} · .* · R\\$`));
    // No zoom mínimo, o título respeita a largura do card e o valor mantém 9 px na tela.
    const px = async (testId: string) =>
      (await c.getByTestId(testId).evaluate((el) => parseFloat(getComputedStyle(el).fontSize))) * zoomMin;
    expect(await px("titulo-distante")).toBeGreaterThanOrEqual(4.5);
    expect(await px("valor-distante")).toBeGreaterThanOrEqual(9);
    // Valor e "/mês": cada parte ≥ 9 px na tela e dentro do card (sem vazar pela direita).
    const cb = (await c.getByTestId("resumo-distante").boundingBox())!;
    const partes = await c.getByTestId("badge-custo").locator(":scope > span").evaluateAll((els) =>
      els.map((e) => ({ texto: (e as HTMLElement).innerText, direita: e.getBoundingClientRect().right, fonte: parseFloat(getComputedStyle(e).fontSize) })),
    );
    expect(partes.map((p) => p.texto).join(" ")).toMatch(/R\$\s?[\d.,]+(\s(?:mil|mi))?\s*\/mês/);
    for (const p of partes) {
      expect(p.direita, `${nome}: ${p.texto}`).toBeLessThanOrEqual(cb.x + cb.width + 1);
      expect(p.fonte * zoomMin, `${nome}: ${p.texto}`).toBeGreaterThanOrEqual(9);
    }
  }
  await foto(page, "7-lod-distante-zoom-minimo");
  // Recorte ampliado da área dos cards, para conferir a leitura no zoom mínimo.
  const caixa = await cards.evaluateAll((els) => {
    const rs = els.map((e) => e.getBoundingClientRect());
    return { x: Math.min(...rs.map((r) => r.left)) - 20, y: Math.min(...rs.map((r) => r.top)) - 20, r: Math.max(...rs.map((r) => r.right)) + 20, b: Math.max(...rs.map((r) => r.bottom)) + 40 };
  });
  await page.screenshot({ path: ".smoke/f1/7-lod-distante-zoom-minimo-recorte.png", clip: { x: caixa.x, y: caixa.y, width: caixa.r - caixa.x, height: caixa.b - caixa.y } });
  // Zoom intermediário (ainda resumo): mais representativo do uso.
  await page.getByRole("button", { name: "Ampliar" }).click();
  await page.getByRole("button", { name: "Ampliar" }).click();
  await page.waitForTimeout(400);
  await expect(cards.first().locator("[data-lod]")).toHaveAttribute("data-lod", "distante");
  await foto(page, "7-lod-distante-zoom-intermediario");
  await page.getByRole("button", { name: "Enquadrar fluxo", exact: true }).click();
  await page.waitForTimeout(400);
  expect((await viewport(page)).zoom).toBeGreaterThanOrEqual(LIMIAR_DISTANTE);
  await expect(cards.first().locator("[data-lod]")).toHaveAttribute("data-lod", "completo");
  expect(erros).toEqual([]);
});

test("A2: ranking inclui rollup dos subprocessos; LOD mantém rollup das raias e subprocessos", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  await page.getByRole("button", { name: "Modelos por área" }).click();
  await page.getByRole("button", { name: "Criar cópia: Armazém de referência — ciclo completo" }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await page.getByRole("button", { name: "9. Ciclo do pedido no armazém", exact: true }).click();
  await page.getByRole("button", { name: "Ocultar navegação" }).click();
  await page.getByRole("button", { name: "Mostrar painel do fluxo" }).click();
  const ranking = page.getByTestId("ranking-custo");
  await expect(ranking.locator('li[data-tipo="subprocesso"]').first()).toBeVisible();
  await expect(ranking.locator('li[data-tipo="subprocesso"]').first()).toContainText(/R\$\s?[\d.,]+/);
  await foto(page, "8-ranking-subprocessos");

  const pb = (await page.locator(".react-flow__pane").boundingBox())!;
  await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2);
  for (let i = 0; i < 12; i++) {
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(300);
  await expect(page.locator(".react-flow__node-subprocesso [data-lod=distante]").first()).toBeVisible();
  await expect(page.getByTestId("rollup-subprocesso").first()).toContainText(/R\$\s?[\d.,]+(\s(?:mil|mi))?\/mês/);
  await expect(page.locator(".react-flow__node-subprocesso").first()).not.toContainText("[MODELO]");
  expect(erros).toEqual([]);
});

test("A1: relatório sinaliza custo incompleto (sem R$ 0 silencioso)", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  await etapa(page, "receber").click();
  await page.getByTestId("abrir-edicao-rapida").click();
  await page.getByTestId("edicao-rapida").getByLabel("Tempo (min)").fill("0");
  await page.keyboard.press("Enter");
  await expect(etapa(page, "receber").getByTestId("badge-custo")).toHaveAttribute("data-situacao", "incompleto");
  await expect(etapa(page, "receber").locator("[data-rascunho]")).toHaveAttribute("data-rascunho", "sim");
  await expect(page.getByRole("status").filter({ hasText: /^Salvo neste navegador$/ })).toHaveText("Salvo neste navegador");
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  await expect(page.getByTestId("relatorio-incompletas")).toContainText("Total subestimado");
  await expect(page.getByTestId("premissa-incompletas")).toContainText("Receber guias (Atual) — falta tempo");
  const linha = page.locator('tr[data-situacao="incompleto"]').first();
  await expect(linha).toContainText("Falta tempo");
  await expect(linha.locator("td").last()).not.toContainText("R$");
  await expect(linha).not.toContainText("R$ 0,00");
  await expect(page.getByText("contadas como R$ 0")).toHaveCount(0);
  // Comparativo por etapa também sinaliza em vez de R$ 0,00.
  await expect(page.locator('td [data-situacao="incompleto"]').first()).toContainText("Falta tempo");
  await foto(page, "9-relatorio", true);
  expect(erros).toEqual([]);
});
