import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { criarClienteDeModelo } from "../src/lib/modelos";
import { VERSAO_DADOS, type Cliente } from "../src/lib/tipos";

const botao = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function preferencias(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:dica-nav:v1", "1");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false }));
  });
}

async function criar(page: Page, modelo: string) {
  await preferencias(page);
  await page.goto("/app");
  await botao(page, "Modelos por área").click();
  await page.getByRole("button", { name: new RegExp("^Criar em novo cliente: " + modelo) }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
}

/** Grava um cliente pronto no navegador antes de abrir o app. */
async function semear(page: Page, cliente: Cliente) {
  await preferencias(page);
  await page.goto("/compartilhar");
  await page.evaluate(async (dados) => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("ops-blueprint-br", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("workflow");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const tx = req.result.transaction("workflow", "readwrite");
        tx.objectStore("workflow").put(dados, "dados-v3");
        tx.oncomplete = () => { req.result.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
    });
  }, { versao: VERSAO_DADOS, clientes: [cliente] });
  await page.goto("/app");
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
}

/** Abre a janela de entrega e devolve o endereço do link compartilhado. */
async function entregar(page: Page) {
  await botao(page, "Entregar ao cliente").click();
  const link = page.getByTestId("abrir-compartilhado");
  await expect(link).toHaveAttribute("href", /\/compartilhar/);
  return (await link.getAttribute("href"))!;
}

async function abrirRelatorio(page: Page) {
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  await expect(page.locator("article.relatorio")).toBeVisible();
}

for (const anual of [112_062, 9_999_999.99]) {
  test(`comparativo com economia anual de ${anual} cabe no quadro (tela e impressão)`, async ({ page }) => {
    const cliente = criarClienteDeModelo("expedicao");
    const fluxo = cliente.fluxos[0];
    const no = fluxo.atual.nodes.find((n) => n.type === "etapa")!;
    Object.assign(no.data, { tempoMinutos: 60, frequenciaMensal: 1, custoHoraManual: anual / 12, sistemaIds: [], recursos: [] });
    fluxo.atual = { nodes: [no], edges: [] };
    fluxo.proposto = { nodes: [], edges: [] };
    await semear(page, cliente);
    await entregar(page);
    await abrirRelatorio(page);
    const medir = () => page.getByTestId("quadro-comparativo").evaluateAll((quadros) => quadros.map((q) => {
      const caixa = q.getBoundingClientRect();
      const valor = q.querySelector('[data-testid="valor-quadro"]')!;
      const faixa = document.createRange();
      faixa.selectNodeContents(valor);
      return { texto: valor.textContent!, fora: [...faixa.getClientRects()].some((r) => r.left < caixa.left - 0.5 || r.right > caixa.right + 0.5) };
    }));
    // Largura útil do A4 em retrato (182 mm) e larguras de tela.
    for (const [largura, midia] of [[688, "print"], [390, "screen"], [768, "screen"], [1280, "screen"]] as const) {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.emulateMedia({ media: midia });
      const quadros = await medir();
      expect(quadros).toHaveLength(4);
      expect(quadros.some((q) => q.texto.replace(/\s/g, " ").includes(anual > 1e6 ? "9.999.999," : "112.062,00"))).toBe(true);
      expect(quadros.filter((q) => q.fora), `${largura} ${midia}`).toEqual([]);
    }
  });
}

/** Maior diferença (px) entre o centro da 1ª linha do nome e o dos números de cada atividade. */
const desnivel = (page: Page) => page.getByTestId("tabela-horas").locator("tbody tr").evaluateAll((linhas) => {
  const centro = (celula: Element) => {
    const texto = document.createTreeWalker(celula, NodeFilter.SHOW_TEXT).nextNode()!;
    const faixa = document.createRange();
    faixa.selectNodeContents(texto);
    const r = faixa.getClientRects()[0];
    return r.top + r.height / 2;
  };
  return Math.max(...linhas.map((tr) => Math.max(...[3, 4, 5].map((i) => Math.abs(centro(tr.children[i - 1]) - centro(tr.children[0]))))));
});

const LIMITES = { "Expedição": [13, 5], Recebimento: [13, null], PCP: [15, null] } as const;

for (const [modelo, [limiteCom, limiteSem]] of Object.entries(LIMITES)) {
  test(`PDF ${modelo}: páginas no limite, rodapé acompanhado e horas alinhadas`, async ({ page }) => {
    await criar(page, modelo);
    const href = await entregar(page);
    const conferir = async (nome: string, limite: number | null) => {
      await page.emulateMedia({ media: "print" });
      const caminho = test.info().outputPath(nome);
      await page.pdf({ path: caminho, preferCSSPageSize: true, printBackground: true });
      const paginas = Number(/Pages:\s+(\d+)/.exec(execFileSync("pdfinfo", [caminho], { encoding: "utf8" }))![1]);
      if (limite) expect(paginas).toBeLessThanOrEqual(limite);
      const ultima = execFileSync("pdftotext", ["-f", String(paginas), "-l", String(paginas), "-layout", caminho, "-"], { encoding: "utf8" });
      // Fora o rodapé do relatório e o da folha, a última página precisa ter conteúdo.
      const resto = ultima.split("\n").filter((l) => l.trim() && !/Tipos não confirmados|Gerado com Expert Flow|Feito com Expert Flow|Diagnóstico de processo/.test(l));
      expect(resto.length, `${nome}: última página só com rodapé`).toBeGreaterThan(0);
    };
    await abrirRelatorio(page);
    await conferir("com-custos.pdf", limiteCom);
    await page.emulateMedia({ media: "screen" });
    await page.goto(href);
    await expect(page.getByTestId("tabela-horas")).toBeVisible();
    await conferir("sem-custos.pdf", limiteSem);
    expect(await desnivel(page)).toBeLessThanOrEqual(1.3);
  });
}

test("compartilhar em 390 px: ampliar preserva o começo e o aviso some quando ele sai da tela", async ({ page }) => {
  await criar(page, "Expedição");
  const href = await entregar(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(href);
  const visor = page.locator(".visor").first();
  const aviso = visor.locator("xpath=..").getByTestId("aviso-continuidade-visor");
  const zoom = visor.locator("xpath=..").locator("output");
  const inicioDentro = () => visor.evaluate((v) => {
    const q = v.getBoundingClientRect(), r = v.querySelector("g[data-forma=inicio] ellipse")!.getBoundingClientRect();
    return r.left >= q.left - 1 && r.right <= q.right + 1 && r.top >= q.top - 1 && r.bottom <= q.bottom + 1;
  });
  const mais = visor.locator("xpath=..").getByTitle("Aumentar zoom");
  const arrastar = async (dx: number) => {
    await visor.scrollIntoViewIfNeeded();
    const q = (await visor.boundingBox())!;
    const x = q.x + q.width / 2, y = q.y + q.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 5 });
    await page.mouse.up();
  };

  // Abertura no começo do fluxo: ampliar não tira o começo da tela.
  await expect(aviso).toBeVisible();
  for (let i = 0; i < 2; i++) await mais.click();
  expect(await inicioDentro()).toBe(true);
  await expect(aviso).toBeVisible();
  await arrastar(-300);
  expect(await inicioDentro()).toBe(false);
  await expect(aviso).toHaveCount(0);
  await arrastar(300);
  expect(await inicioDentro()).toBe(true);
  await expect(aviso).toBeVisible();

  // Do desenho inteiro até 200%: o começo continua visível.
  await visor.locator("xpath=..").getByRole("button", { name: "Ajustar", exact: true }).click();
  for (let i = 0; i < 4; i++) await mais.click();
  await expect(zoom).toHaveText("200%");
  expect(await inicioDentro()).toBe(true);
});

test("compartilhar em 390 px sem evento de início: o aviso segue a borda esquerda do desenho", async ({ page }) => {
  const cliente = criarClienteDeModelo("expedicao");
  const fluxo = cliente.fluxos[0];
  for (const cenario of [fluxo.atual, fluxo.proposto!]) {
    const inicios = new Set(cenario.nodes.filter((n) => n.type === "inicio").map((n) => n.id));
    cenario.nodes = cenario.nodes.filter((n) => !inicios.has(n.id));
    cenario.edges = cenario.edges.filter((e) => !inicios.has(e.source) && !inicios.has(e.target));
  }
  await semear(page, cliente);
  const href = await entregar(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(href);
  const visor = page.locator(".visor").first();
  const aviso = visor.locator("xpath=..").getByTestId("aviso-continuidade-visor");
  await expect(visor.locator("g[data-forma=inicio]")).toHaveCount(0);
  await expect(aviso).toBeVisible();
  const arrastar = async (dx: number) => {
    await visor.scrollIntoViewIfNeeded();
    const q = (await visor.boundingBox())!;
    const x = q.x + q.width / 2, y = q.y + q.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 5 });
    await page.mouse.up();
  };
  await arrastar(-300);
  await expect(aviso).toHaveCount(0);
  await arrastar(300);
  await expect(aviso).toBeVisible();
});

/** Menor letra na tela nos cabeçalhos de fase e rótulos de ligação cobertos por outra linha, seta ou rótulo. */
const canvas = (page: Page) => page.evaluate(() => {
  let menor = Infinity;
  for (const cab of document.querySelectorAll<HTMLElement>('[data-testid="cabecalho-raia"]')) {
    const escala = cab.getBoundingClientRect().width / cab.offsetWidth;
    for (const el of cab.querySelectorAll<HTMLElement>("*")) {
      if (![...el.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim()) || !el.getClientRects().length) continue;
      menor = Math.min(menor, parseFloat(getComputedStyle(el).fontSize) * escala);
    }
  }
  const arestas = [...document.querySelectorAll(".react-flow__edge")];
  const cobertos: string[] = [];
  let rotulos = 0;
  for (const g of arestas) {
    const fundo = g.querySelector(".react-flow__edge-textbg");
    const nome = g.querySelector(".react-flow__edge-text")?.textContent ?? "";
    if (!fundo || !/SIM|NÃO/.test(nome)) continue;
    rotulos++;
    const r = fundo.getBoundingClientRect();
    for (const outra of arestas) {
      if (outra === g) continue;
      const caminho = outra.querySelector<SVGPathElement>(".react-flow__edge-path")!;
      const m = caminho.getScreenCTM()!;
      for (let l = 0, total = caminho.getTotalLength(); l <= total; l += 2) {
        const p = caminho.getPointAtLength(l).matrixTransform(m);
        if (p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom) { cobertos.push(`${g.getAttribute("data-testid")} por ${outra.getAttribute("data-testid")}`); break; }
      }
      const b = outra.querySelector(".react-flow__edge-textbg")?.getBoundingClientRect();
      if (b && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top) cobertos.push(`${g.getAttribute("data-testid")} sob rótulo`);
    }
  }
  return { menor, rotulos, cobertos };
});

for (const [width, height] of [[1280, 800], [1366, 768], [1440, 900], [1920, 1080]]) {
  test(`PCP em ${width}×${height}: letra da fase legível e rótulos SIM/NÃO livres`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await criar(page, "PCP");
    for (const cenario of ["Atual", "Proposto"]) {
      await page.getByRole("button", { name: new RegExp("^" + cenario) }).first().click();
      await botao(page, "Enquadrar fluxo").click();
      await expect.poll(async () => {
        const c = await canvas(page);
        return { legivel: c.menor >= 7, temRotulos: c.rotulos > 0, cobertos: c.cobertos };
      }, { message: cenario }).toEqual({ legivel: true, temRotulos: true, cobertos: [] });
    }
  });
}

test("custos de referência da Expedição intactos no relatório", async ({ page }) => {
  await criar(page, "Expedição");
  await entregar(page);
  await abrirRelatorio(page);
  const texto = (await page.locator("article.relatorio").innerText()).replace(/\s/g, " ");
  for (const valor of ["R$ 33.197,40", "R$ 30.507,42", "R$ 2.689,98"]) expect(texto).toContain(valor);
});
