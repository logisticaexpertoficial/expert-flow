import { expect, test, type Page } from "@playwright/test";
import { codificarPacote, criarPacote } from "../src/lib/compartilhar";
import { criarClienteDeModelo } from "../src/lib/modelos";

// Frente 4 — acessibilidade WCAG 2.2 AA, sem dependência nova. Checklist manual em docs/acessibilidade.md.

async function abrirEditor(page: Page) {
  await page.goto("/app?modelo=expedicao");
  await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
  await expect(page.locator(".react-flow__node-etapa").first().or(page.getByRole("button", { name: "Lista", exact: true }))).toBeVisible();
}

async function linkCompartilhado(semCustos = false) {
  const cliente = criarClienteDeModelo("expedicao");
  const pacote = criarPacote(cliente, cliente.fluxos[0]!.id, { semCustos });
  return `/compartilhar#p=${await codificarPacote(pacote)}`;
}

/** Ids do cliente e do fluxo abertos, depois de gravados neste navegador. */
async function rotaRelatorio(page: Page) {
  await abrirEditor(page);
  const ler = () => page.evaluate(async () => {
    if (!(await indexedDB.databases()).some((d) => d.name === "ops-blueprint-br")) return null;
    return new Promise<string | null>((resolve, reject) => {
      const req = indexedDB.open("ops-blueprint-br");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const get = req.result.transaction("workflow").objectStore("workflow").get("dados-v3");
        get.onsuccess = () => {
          req.result.close();
          const c = get.result?.clientes?.[0];
          resolve(c?.fluxos?.[0] ? `/relatorio?cliente=${c.id}&fluxo=${c.fluxos[0].id}` : null);
        };
      };
    });
  });
  await expect.poll(ler).not.toBeNull();
  return (await ler())!;
}

const ROTAS: { nome: string; abrir: (page: Page) => Promise<void> }[] = [
  { nome: "/", abrir: async (page) => { await page.goto("/"); } },
  { nome: "/app", abrir: abrirEditor },
  {
    nome: "/relatorio",
    abrir: async (page) => {
      await page.goto(await rotaRelatorio(page));
      await expect(page.getByTestId("capa")).toBeVisible();
    },
  },
  {
    nome: "/compartilhar",
    abrir: async (page) => {
      await page.goto(await linkCompartilhado());
      await expect(page.getByTestId("selo-somente-leitura")).toBeVisible();
    },
  },
  {
    nome: "/compartilhar sem valores em R$",
    abrir: async (page) => {
      await page.goto(await linkCompartilhado(true));
      await expect(page.getByTestId("aviso-sem-custos")).toBeVisible();
    },
  },
  { nome: "/compartilhar sem dados", abrir: async (page) => { await page.goto("/compartilhar"); await expect(page.getByRole("button", { name: "Abrir arquivo .obp" })).toBeVisible(); } },
];

/** Problemas de estrutura e nomes acessíveis no que está renderizado. */
function auditar(page: Page) {
  return page.evaluate(() => {
    const problemas: string[] = [];
    const renderizado = (e: Element) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden" && !e.closest("[inert], [aria-hidden=true]");
    const resumo = (e: Element) => e.outerHTML.slice(0, 160);

    const titulos = Array.from(document.querySelectorAll("h1,h2,h3,h4,h5,h6")).filter(renderizado);
    const h1 = titulos.filter((t) => t.tagName === "H1").length;
    if (h1 !== 1) problemas.push(`h1 na página: ${h1}`);
    let nivel = 1;
    for (const t of titulos) {
      const n = Number(t.tagName[1]);
      if (n > nivel + 1) problemas.push(`salto de título h${nivel} → h${n}: ${t.textContent}`);
      nivel = n;
    }

    for (const img of Array.from(document.images)) if (!img.hasAttribute("alt")) problemas.push(`imagem sem alt: ${resumo(img)}`);

    const texto = (e: Element): string => Array.from(e.childNodes).map((n) => {
      if (n.nodeType === Node.TEXT_NODE) return n.textContent ?? "";
      if (!(n instanceof Element) || n.getAttribute("aria-hidden") === "true" || getComputedStyle(n).display === "none") return "";
      return n.getAttribute("aria-label") ?? n.getAttribute("alt") ?? texto(n);
    }).join("").trim();
    const rotulado = (e: Element) => (e.getAttribute("aria-labelledby") ?? "").split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join("").trim();
    for (const e of Array.from(document.querySelectorAll("a[href], button, summary, [role=button], [role=menuitem], [role=tab]")).filter(renderizado)) {
      if (!(e.getAttribute("aria-label")?.trim() || rotulado(e) || texto(e))) problemas.push(`controle sem nome: ${resumo(e)}`);
    }
    for (const e of Array.from(document.querySelectorAll<HTMLInputElement>("input:not([type=hidden]), select, textarea")).filter(renderizado)) {
      if (!(e.getAttribute("aria-label") || rotulado(e) || (e.labels && texto(e.labels[0] ?? e)) || e.title || e.placeholder)) problemas.push(`campo sem nome: ${resumo(e)}`);
    }
    return problemas;
  });
}

/** Contraste do texto em HTML (1.4.3): 4,5:1, ou 3:1 para texto grande. */
function contraste(page: Page) {
  return page.evaluate(() => {
    type Cor = [number, number, number, number];
    const ler = (s: string): Cor | null => {
      const n = s.match(/^rgba?\(([^)]+)\)$/)?.[1]?.split(/[ ,/]+/).filter(Boolean).map(Number);
      return n ? [n[0]!, n[1]!, n[2]!, n[3] ?? 1] : null;
    };
    const sobre = (c: Cor, f: Cor): Cor => [0, 1, 2].map((i) => c[i]! * c[3] + f[i]! * (1 - c[3])).concat(1) as Cor;
    const luz = (c: Cor) => {
      const [r, g, b] = [0, 1, 2].map((i) => { const v = c[i]! / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const falhas = new Set<string>();
    const andar = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (andar.nextNode()) {
      const no = andar.currentNode;
      const el = no.parentElement;
      if (!el || !no.textContent?.trim() || el instanceof SVGElement) continue;
      if (el.closest("[aria-hidden=true], [inert], :disabled, [aria-disabled=true], .sr-only, script, style, option")) continue;
      const faixa = document.createRange();
      faixa.selectNodeContents(no);
      const r = faixa.getBoundingClientRect();
      const estilo = getComputedStyle(el);
      if (r.width < 2 || r.height < 2 || estilo.visibility === "hidden") continue;
      const camadas: Cor[] = [];
      let opacidade = 1;
      let imagem = false;
      for (let e: Element | null = el; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        opacidade *= Number(s.opacity);
        if (s.backgroundImage !== "none" && !camadas.some((c) => c[3] === 1)) imagem = true;
        const c = ler(s.backgroundColor);
        if (c && c[3] > 0) camadas.push(c);
        // Elemento sr-only (1 px, recortado): não é texto visível.
        if (s.position === "absolute" && s.width === "1px" && s.height === "1px") opacidade = 0;
      }
      const cor = ler(estilo.color);
      if (imagem || opacidade === 0 || !cor) continue;
      const fundo = camadas.reduceRight<Cor>((f, c) => sobre(c, f), [255, 255, 255, 1]);
      const frente = sobre([cor[0], cor[1], cor[2], cor[3] * opacidade], fundo);
      const [a, b] = [luz(frente), luz(fundo)].sort((x, y) => y - x);
      const razao = (a! + 0.05) / (b! + 0.05);
      const px = parseFloat(estilo.fontSize);
      const minimo = px >= 24 || (px >= 18.66 && Number(estilo.fontWeight) >= 700) ? 3 : 4.5;
      if (razao < minimo - 0.01) falhas.add(`${razao.toFixed(2)}:1 "${no.textContent.trim().slice(0, 40)}" (${estilo.color} em rgb(${fundo.slice(0, 3).map(Math.round)}), ${px}px)`);
    }
    return [...falhas];
  });
}

const TELAS = [
  { nome: "desktop", viewport: { width: 1440, height: 900 } },
  { nome: "mobile", viewport: { width: 390, height: 844 } },
];

for (const tela of TELAS) {
  test.describe(tela.nome, () => {
    test.use({ viewport: tela.viewport });

    for (const rota of ROTAS) {
      test(`${rota.nome}: pular para o conteúdo, idioma, títulos, nomes e contraste`, async ({ page }) => {
        await rota.abrir(page);
        await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
        await expect(page.locator("main#conteudo-principal")).toHaveCount(1);
        await expect(page.locator("h1").first()).toBeAttached();

        const url = page.url();
        const pular = page.getByRole("link", { name: "Pular para o conteúdo" });
        await page.keyboard.press("Tab");
        await expect(pular).toBeFocused();
        await expect(pular).toBeInViewport();
        await page.keyboard.press("Enter");
        await expect(page.locator("#conteudo-principal")).toBeFocused();
        // A URL não muda: em /compartilhar o "#" carrega os dados.
        expect(page.url()).toBe(url);

        expect(await auditar(page)).toEqual([]);
        expect(await contraste(page)).toEqual([]);
      });
    }

    test("/relatorio sem a capa continua com um h1", async ({ page }) => {
      await page.goto(await rotaRelatorio(page));
      await page.getByTestId("modelo-personalizado").click();
      await page.getByRole("checkbox", { name: "Capa" }).uncheck();
      await expect(page.getByTestId("capa")).toHaveCount(0);
      expect(await auditar(page)).toEqual([]);
    });
  });
}

test.describe("teclado no editor", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  const anuncio = (page: Page) => page.getByTestId("anuncios-canvas");

  test("selecionar, mover, excluir, desfazer e anunciar", async ({ page }) => {
    await abrirEditor(page);
    await expect(anuncio(page)).toHaveAttribute("aria-live", "polite");
    const cards = page.locator(".react-flow__node-etapa");
    const total = await cards.count();
    const id = (await cards.first().getAttribute("data-id"))!;
    const card = page.locator(`.react-flow__node[data-id="${id}"]`);
    await expect(page.locator('[id^="react-flow__node-desc"]')).toContainText("Pressione Enter");

    await card.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("complementary", { name: "Painel lateral" })).toBeVisible();
    await expect(anuncio(page)).toContainText("Selecionado: Atividade");

    await page.getByRole("button", { name: "Fechar painel" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("complementary", { name: "Painel lateral" })).toHaveCount(0);
    await expect(page.getByTestId("area-desenho")).toBeFocused();
    await expect(anuncio(page)).toHaveText("Seleção removida");

    await card.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("complementary", { name: "Painel lateral" })).toBeVisible();
    await card.focus();
    const antes = await card.getAttribute("style");
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => card.getAttribute("style")).not.toBe(antes);
    await expect(anuncio(page)).toContainText("Movido: Atividade");

    await page.keyboard.press("Delete");
    await expect(cards).toHaveCount(total - 1);
    await expect(anuncio(page)).toContainText("Removido: Atividade");
    await expect(page.getByTestId("area-desenho")).toBeFocused();

    await page.keyboard.press("Control+z");
    await expect(cards).toHaveCount(total);
    await expect(anuncio(page)).toContainText("Adicionado: Atividade");
  });

  test("conexões têm nome em português e cenário alternado é avisado", async ({ page }) => {
    await abrirEditor(page);
    const conexoes = page.locator(".react-flow__edge");
    await expect(conexoes.first()).toHaveAttribute("aria-label", /^Conexão de .+ para .+/);
    const nomes = await conexoes.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
    expect(nomes.filter((n) => !/^Conexão de .+ para .+/.test(n))).toEqual([]);
    await page.keyboard.press("Control+k");
    const paleta = page.getByTestId("paleta");
    await expect(paleta).toBeVisible();
    await page.keyboard.type("proposto");
    await page.keyboard.press("Enter");
    await expect(paleta).toHaveCount(0);
    await expect(anuncio(page)).toHaveText("Cenário Proposto aberto");
  });

  test("diálogo Entregar: foco entra, Escape fecha e o foco volta ao botão", async ({ page }) => {
    await abrirEditor(page);
    const botao = page.getByRole("button", { name: "Entregar ao cliente" });
    await botao.focus();
    await page.keyboard.press("Enter");
    const caixa = page.getByRole("dialog", { name: "Entregar ao cliente" });
    await expect(caixa).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(caixa).toHaveCount(0);
    await expect(botao).toBeFocused();
  });

  test("movimento reduzido zera as transições", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const duracao = await page.getByRole("link", { name: "Abrir ferramenta" }).evaluate((e) => {
      e.style.transition = "color 1s";
      return getComputedStyle(e).transitionDuration;
    });
    expect(parseFloat(duracao)).toBeLessThan(0.001);
  });
});

test.describe("níveis de título no comparativo", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  const titulo = (page: Page, nivel: number) => page.getByRole("heading", { level: nivel, name: "Diferença por atividade" });

  test("editor usa h2; relatório usa h3 abaixo do h2 da seção", async ({ page }) => {
    const relatorio = await rotaRelatorio(page);
    await page.keyboard.press("Control+k");
    await page.keyboard.type("comparativo");
    await page.keyboard.press("Enter");
    await expect(titulo(page, 2)).toBeVisible();
    await expect(page.getByTestId("comparativo-economia-total").locator("h2")).toHaveCount(1);

    await page.goto(relatorio);
    await expect(page.getByRole("heading", { level: 2, name: /Comparativo por atividade/ })).toBeVisible();
    await expect(titulo(page, 3)).toBeVisible();
    await expect(titulo(page, 2)).toHaveCount(0);
    await expect(page.getByTestId("comparativo-economia-total").locator("h3")).toHaveCount(1);
  });
});

test.describe("visor do desenho compartilhado", () => {
  for (const semCustos of [false, true]) {
    test(`setas deslocam o desenho (${semCustos ? "sem" : "com"} valores em R$)`, async ({ page }) => {
      await page.goto(await linkCompartilhado(semCustos));
      const visor = page.getByRole("group", { name: /^Desenho do fluxo atual: use as setas/ });
      const desenho = visor.locator('svg[aria-label="Desenho do processo"]');
      await page.getByTitle("Aumentar zoom").first().click();
      // Tab a partir do botão anterior: o visor está na ordem do teclado e mostra o anel de foco.
      await page.getByRole("button", { name: "Tela cheia" }).first().focus();
      await page.keyboard.press("Tab");
      await expect(visor).toBeFocused();
      expect(await visor.evaluate((e) => getComputedStyle(e).boxShadow)).not.toBe("none");

      const posicao = async () => {
        const [d, v] = [(await desenho.boundingBox())!, (await visor.boundingBox())!];
        return { x: Math.round(d.x - v.x), y: Math.round(d.y - v.y) };
      };
      const antes = await posicao();
      await page.keyboard.press("ArrowRight");
      await expect.poll(posicao).toEqual({ x: antes.x - 40, y: antes.y });
      await page.keyboard.press("Shift+ArrowDown");
      await expect.poll(posicao).toEqual({ x: antes.x - 40, y: antes.y - 160 });
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("Shift+ArrowUp");
      await expect.poll(posicao).toEqual(antes);
    });
  }
});

test.describe("teclado no editor do celular", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("pular para o conteúdo com a navegação aberta fecha a navegação", async ({ page }) => {
    await abrirEditor(page);
    await page.getByRole("button", { name: "Mostrar navegação" }).click();
    await page.getByRole("link", { name: "Pular para o conteúdo" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("complementary", { name: "Navegação" })).toHaveCount(0);
    await expect(page.locator("#conteudo-principal")).toBeFocused();
  });

  test("navegação sobreposta e menu devolvem o foco", async ({ page }) => {
    await abrirEditor(page);
    const abrirNav = page.getByRole("button", { name: "Mostrar navegação" });
    await abrirNav.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Fechar navegação" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("complementary", { name: "Navegação" })).toHaveCount(0);
    await expect(abrirNav).toBeFocused();

    const mais = page.getByRole("button", { name: "Mais ações", exact: true });
    await mais.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu", { name: "Mais ações" })).toBeVisible();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu", { name: "Mais ações" })).toHaveCount(0);
    await expect(mais).toBeFocused();
  });
});
