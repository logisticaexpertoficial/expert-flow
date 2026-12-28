import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";

// v0.10.1 — IA no topo, pílula de custo, barra inferior do celular, Exportar agora e enquadramento.
const foto = (page: Page, nome: string) => page.screenshot({ path: `.smoke/v0101/${nome}.png` });

async function abrir(page: Page, largura: number, altura: number) {
  await page.setViewportSize({ width: largura, height: altura });
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  await page.goto("/app");
  if ((page.viewportSize()?.width ?? 0) <= 640) await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(400);
}
const caixa = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { x1: b.x, y1: b.y, x2: b.x + b.width, y2: b.y + b.height };
};
type Caixa = Awaited<ReturnType<typeof caixa>>;
const cruzam = (a: Caixa, b: Caixa) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;

for (const cenario of ["Atual", "Proposto"] as const) {
  for (const largura of [360, 390]) {
    test.describe(`celular ${largura}px no ${cenario}`, () => {
      test.use({ hasTouch: true, isMobile: true });
      test("IA no topo, pílula de uma linha e barra inferior sem sobreposição", async ({ page }) => {
        await abrir(page, largura, 844);
        await page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: cenario, exact: true }).tap();
        await page.waitForTimeout(500);

        // Topo: tudo dentro da tela, sem um botão por cima do outro.
        const ia = page.getByTestId("botao-ia");
        await expect(ia).toBeVisible();
        await expect(ia).toHaveText("IA", { useInnerText: true });
        const topo: Caixa[] = [];
        for (const b of await page.locator("header button:visible").all()) topo.push(await caixa(b));
        for (const [i, a] of topo.entries()) {
          expect(a.x1).toBeGreaterThanOrEqual(0);
          expect(a.x2).toBeLessThanOrEqual(largura);
          for (const b of topo.slice(i + 1)) expect(cruzam(a, b)).toBe(false);
        }

        // Pílula: uma linha; os detalhes abrem em folha e o desenho continua à vista.
        const pilula = page.getByTestId("consolidado-pilula");
        await expect(pilula).toHaveText(cenario === "Atual" ? /^R\$\s16\smil\/mês$/ : /^↓ R\$\s8\.980\/mês · 56%$/);
        const p = await caixa(pilula);
        expect(p.y2 - p.y1).toBeLessThanOrEqual(46);
        await pilula.tap();
        const folha = page.getByTestId("consolidado-folha");
        await expect(folha.getByTestId("consolidado-gente")).toBeVisible();
        expect((await caixa(folha)).y1).toBeGreaterThan(844 * 0.37);
        await foto(page, `${largura}-${cenario}-folha`);
        // Tocar no desenho fecha a folha sem selecionar nada.
        // v0.12.1: o mapa abre no evento de início, encostado à esquerda; o ponto livre fica acima dos cards.
        await page.touchscreen.tap(150, 240);
        await expect(folha).toHaveCount(0);
        await expect(page.getByRole("complementary", { name: "Painel lateral" })).toHaveCount(0);
        await expect(page.locator(".react-flow__node.selected")).toHaveCount(0);

        // Barra inferior: uma linha, inteira na tela, sem tocar em Enquadrar nem na marca do React Flow.
        const barra = await caixa(page.getByTestId("barra-status"));
        expect(barra.y2).toBeLessThanOrEqual(844);
        expect(barra.y2 - barra.y1).toBeLessThanOrEqual(46);
        const enquadrar = await caixa(page.getByRole("button", { name: "Enquadrar fluxo" }));
        expect(enquadrar.y2).toBeLessThan(barra.y1);
        expect((await caixa(page.locator(".react-flow__attribution"))).y2).toBeLessThan(barra.y1);
        if (cenario === "Proposto") {
          const estado = await caixa(page.getByTestId("estado-proposto-badge"));
          expect(estado.y1).toBeGreaterThanOrEqual(barra.y1);
          expect(estado.y2).toBeLessThanOrEqual(barra.y2);
          expect(cruzam(estado, await caixa(page.getByTestId("sem-problemas")))).toBe(false);

          // Etiquetas de economia: dentro do próprio card, longe do conector de baixo.
          for (const no of await page.locator(".react-flow__node-etapa").all()) {
            const etiqueta = no.getByTestId("delta-atividade");
            if (!(await etiqueta.count())) continue;
            const [e, n, c] = [await caixa(etiqueta), await caixa(no), await caixa(no.locator(".react-flow__handle-bottom"))];
            expect(e.x2).toBeLessThanOrEqual(n.x2);
            expect(e.y2).toBeLessThanOrEqual(n.y2);
            expect(cruzam(e, c)).toBe(false);
          }
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largura);
        await foto(page, `${largura}-${cenario}`);
      });
    });
  }
}

test("celular: IA no topo e sugestões no menu em 360 px", async ({ page }) => {
  await abrir(page, 360, 740);
  await page.getByRole("button", { name: "Mais ações" }).click();
  await expect(page.getByTestId("menu-sugestoes")).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /Conectar IA/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByTestId("botao-ia").click();
  const janela = page.getByRole("dialog", { name: "Conectar IA" });
  await expect(janela).toBeVisible();
  expect((await caixa(janela)).y2).toBe(740);
  await page.getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(janela).toHaveCount(0);
});

test("conectar pelo topo: login, volta no Rascunho e ponto verde; cancelar volta para a janela", async ({ page }) => {
  let autorizar = false;
  await page.route("https://openrouter.ai/**", (rota) => {
    const url = new URL(rota.request().url());
    if (url.pathname !== "/auth") return rota.fulfill({ json: { key: "sk-or-teste" }, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
    const volta = new URL(url.searchParams.get("callback_url")!);
    if (autorizar) { volta.searchParams.set("code", "c"); volta.searchParams.set("state", url.searchParams.get("state")!); }
    return rota.fulfill({ contentType: "text/html", body: `<a href="${volta.toString().replace(/&/g, "&amp;")}">Voltar</a>` });
  });
  await abrir(page, 1366, 768);
  const janela = page.getByRole("dialog", { name: "Conectar IA" });
  const entrar = async () => {
    await janela.getByRole("button", { name: "Conectar IA" }).click();
    await page.getByRole("link", { name: "Voltar" }).click();
  };
  await page.getByTestId("botao-ia").click();
  await entrar();
  await expect(janela).toBeVisible();
  autorizar = true;
  await entrar();
  await expect(page.getByRole("button", { name: "Organizar com IA" })).toBeVisible();
  await page.keyboard.press("Escape");
  const ia = page.getByTestId("botao-ia");
  await expect(ia).toHaveAttribute("data-conectada", "sim");
  await ia.click();
  await expect(page.getByRole("button", { name: "Organizar com IA" })).toBeVisible();
  await page.getByRole("button", { name: "Desconectar" }).click();
  await expect(ia).toHaveAttribute("data-conectada", "nao");
});

test("chave própria: recusada avisa; aceita conecta e abre o Rascunho", async ({ page }) => {
  let status = 401;
  await page.route("https://openrouter.ai/**", (rota) => rota.fulfill({ status: rota.request().method() === "OPTIONS" ? 204 : status, json: {}, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
  await abrir(page, 1366, 768);
  await page.getByTestId("botao-ia").click();
  await page.getByText("Já tenho uma chave de API").click();
  await page.getByLabel("Chave de API do OpenRouter").fill("sk-or-v1-abcdef123");
  await page.getByRole("button", { name: "Usar chave" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("recusou");
  status = 200;
  await page.getByRole("button", { name: "Usar chave" }).click();
  await expect(page.getByRole("button", { name: "Organizar com IA" })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain("abcdef123");
});

for (const [largura, altura] of [[1440, 900], [390, 844]]) {
  test(`Exportar agora baixa o backup completo e encerra o aviso em ${largura}px`, async ({ page }) => {
    await abrir(page, largura, altura);
    await expect(page.getByTestId("aviso-backup")).toHaveCount(0);
    if (largura < 640) await page.getByRole("button", { name: "Mais elementos" }).click();
    await page.getByRole("button", { name: "Decisão", exact: true }).click();
    await expect(page.getByTestId("aviso-backup")).toBeVisible();
    const espera = page.waitForEvent("download");
    await page.getByRole("button", { name: "Exportar agora" }).click();
    const arquivo = await espera;
    expect(arquivo.suggestedFilename()).toMatch(/\.json$/);
    const backup = JSON.parse(readFileSync((await arquivo.path())!, "utf8"));
    expect(backup).toMatchObject({ app: "ops-blueprint-br", escopo: "tudo" });
    expect(backup.clientes[0].fluxos[0].atual.nodes.some((n: { type: string }) => n.type === "decisao")).toBe(true);
    await expect(page.getByTestId("aviso-backup")).toHaveCount(0);
    // A data fica guardada: o aviso não volta ao recarregar.
    await page.waitForTimeout(900);
    await page.reload();
    if (largura <= 640) await page.getByRole("button", { name: "Mapa", exact: true }).click();
    await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
    await expect(page.getByTestId("aviso-backup")).toHaveCount(0);
  });
}

for (const [largura, altura] of [[1024, 640], [1280, 720], [1366, 768], [1440, 900]]) {
  test(`enquadrar em ${largura}×${altura}: nenhum nó fica sob as ferramentas ou o custo`, async ({ page }) => {
    await abrir(page, largura, altura);
    const cobertos = () => page.evaluate(() => {
      const r = (e: Element) => e.getBoundingClientRect();
      const paineis = [...document.querySelectorAll("[data-testid=ferramentas-canvas], [data-testid=consolidado-fluxo]")].map(r);
      return [...document.querySelectorAll(".react-flow__node")].filter((n) => paineis.some((q) => {
        const b = r(n);
        return b.left < q.right && q.left < b.right && b.top < q.bottom && q.top < b.bottom;
      })).length;
    });
    for (const cenario of ["Atual", "Proposto"]) {
      await page.getByRole("button", { name: cenario, exact: true }).click();
      await page.getByRole("button", { name: "Enquadrar fluxo" }).click();
      await page.waitForTimeout(500);
      expect(await cobertos(), cenario).toBe(0);
    }
  });
}

test("subprocesso novo nasce à vista e perto do centro; calculadora explica o limite", async ({ page }) => {
  await abrir(page, 1440, 900);
  await page.getByRole("button", { name: "Subprocesso", exact: true }).click();
  await page.waitForTimeout(500);
  const no = page.locator(".react-flow__node.selected");
  await expect(no).toBeInViewport({ ratio: 1 });
  const n = await caixa(no);
  const q = await caixa(page.locator(".react-flow"));
  expect(Math.hypot((n.x1 + n.x2 - q.x1 - q.x2) / 2, (n.y1 + n.y2 - q.y1 - q.y2) / 2)).toBeLessThan(420);

  await page.getByTestId("topo-gente").click();
  const calc = page.locator("details").filter({ hasText: "Calcular a partir do salário" }).first();
  await calc.locator("summary").click();
  await calc.getByLabel("Salário mensal (R$)").fill("-100");
  await expect(calc.getByRole("alert")).toContainText("não pode ser negativo");
  await expect(calc.getByRole("button", { name: "Aplicar" })).toBeDisabled();
  await calc.getByLabel("Salário mensal (R$)").fill("2.200");
  await calc.getByLabel("Horas/mês").fill("900");
  await expect(calc.getByRole("alert")).toContainText("o máximo é 744");
  await calc.getByLabel("Horas/mês").fill("220");
  await expect(calc).toContainText("R$ 10,00/h");
  await foto(page, "calculadora");
});
