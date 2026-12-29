import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { criarElemento } from "../src/lib/elementos";
import { criarClienteDeModelo, MODELOS } from "../src/lib/modelos";
import { criarCliente, criarFluxo } from "../src/lib/operacoes";
import { VERSAO_DADOS, type Cenario, type Cliente } from "../src/lib/tipos";

/** Grava os clientes direto no armazenamento do navegador e abre o app. */
async function abrirCom(page: Page, clientes: Cliente[]) {
  await page.goto("/compartilhar");
  await page.evaluate(async (dados) => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:dica-nav:v1", "1");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: false, painel: false }));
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
  }, { versao: VERSAO_DADOS, clientes });
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
}

test("alças ficam ocultas em repouso e aparecem no hover, na seleção e ao conectar; a Decisão liga por arrasto", async ({ page }) => {
  const cliente = criarCliente("Alças");
  const atual: Cenario = { nodes: [], edges: [] };
  const tipos = ["inicio", "etapa", "decisao", "subprocesso", "fim"] as const;
  tipos.forEach((tipo, i) => atual.nodes.push({ ...criarElemento(tipo, { x: i * 300, y: i % 2 ? 40 : 0 }, atual), id: tipo }));
  cliente.fluxos.push({ ...criarFluxo("Alças"), atual });
  await abrirCom(page, [cliente]);

  const no = (id: string) => page.getByTestId(`rf__node-${id}`);
  const alcas = (id: string) => no(id).locator(".react-flow__handle");
  const opacidade = async (id: string, valor: "0" | "1") => {
    const todas = await alcas(id).all();
    expect(todas.length).toBeGreaterThan(0);
    for (const alca of todas) await expect(alca).toHaveCSS("opacity", valor);
  };
  const longe = () => page.mouse.move(1, 1);

  for (const tipo of tipos) {
    await longe();
    await opacidade(tipo, "0");
    await no(tipo).hover({ position: { x: 12, y: 12 } });
    await opacidade(tipo, "1");
  }
  for (const tipo of tipos) {
    // No centro; no canto do subprocesso, que sem fluxo tem botões no meio.
    await no(tipo).click(tipo === "subprocesso" ? { position: { x: 12, y: 12 } } : {});
    await expect(no(tipo)).toHaveClass(/selected/);
    await longe();
    await opacidade(tipo, "1");
    await page.keyboard.press("Escape");
  }

  await page.getByRole("button", { name: "Conectar", exact: true }).click();
  await longe();
  for (const tipo of tipos) await opacidade(tipo, "1");
  await page.getByRole("button", { name: "Conectar", exact: true }).click();

  const centro = async (alvo: Locator) => {
    const b = (await alvo.boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  await page.getByRole("button", { name: "Enquadrar fluxo" }).click();
  await no("decisao").hover();
  const a = await centro(no("decisao").locator('.react-flow__handle[data-handlepos="right"]'));
  const b = await centro(no("subprocesso").locator('.react-flow__handle[data-handlepos="left"]'));
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 14 });
  await page.mouse.up();
  await expect(page.locator('.react-flow__edge[aria-label="Conexão de Decisão para Subprocesso"]')).toHaveCount(1);
});

test("no canvas, nenhuma ligação dos modelos prontos atravessa card", async ({ page }) => {
  const falhas: string[] = [];
  for (const modelo of MODELOS) {
    const cliente = criarClienteDeModelo(modelo.id);
    for (const fluxo of cliente.fluxos) {
      for (const cenario of [fluxo.atual, fluxo.proposto]) {
        if (!cenario) continue;
        const onde = `${modelo.id}/${fluxo.nome}/${cenario === fluxo.atual ? "atual" : "proposto"}`;
        await abrirCom(page, [{ ...cliente, fluxos: [{ ...fluxo, atual: cenario, proposto: null }] }]);
        await expect(page.locator(".react-flow__edge"), onde).toHaveCount(cenario.edges.length);
        // Dois quadros para o React Flow medir os cards e redesenhar as linhas.
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        falhas.push(...await page.evaluate((onde) => {
          const cards = [...document.querySelectorAll<HTMLElement>(".react-flow__node:not(.react-flow__node-raia)")].map((el) => {
            const m = new DOMMatrix(getComputedStyle(el).transform);
            return { id: el.dataset.id!, left: m.e, top: m.f, right: m.e + el.offsetWidth, bottom: m.f + el.offsetHeight };
          });
          const ruins: string[] = [];
          for (const aresta of document.querySelectorAll(".react-flow__edge")) {
            const d = aresta.querySelector(".react-flow__edge-path")!.getAttribute("d")!;
            // Vértices do traçado: início, o canto de cada curva (controle do Q) e o fim.
            const trechos = [...d.matchAll(/([MLQ]) ([^MLQ]+)/g)].map((m) => ({ c: m[1], n: m[2].trim().split(/[ ,]+/).map(Number) }));
            const pontos = trechos.filter((t, i) => t.c === "M" || t.c === "Q" || i === trechos.length - 1).map((t) => ({ x: t.n[0], y: t.n[1] }));
            for (let i = 1; i < pontos.length; i++) {
              const a = pontos[i - 1], b = pontos[i];
              for (const c of cards) {
                // 1 px de tolerância: encostar na borda não é atravessar.
                if (Math.max(a.x, b.x) > c.left + 1 && Math.min(a.x, b.x) < c.right - 1 && Math.max(a.y, b.y) > c.top + 1 && Math.min(a.y, b.y) < c.bottom - 1) {
                  ruins.push(`${onde}: ${aresta.getAttribute("aria-label")} atravessa ${c.id}`);
                }
              }
            }
          }
          return ruins;
        }, onde));
      }
    }
  }
  expect(falhas).toEqual([]);
});

test("Expedição: relatório, título, PDF e versão sem valores", async ({ page }) => {
  const depreciacoes: string[] = [];
  page.context().on("console", (m) => { if (m.text().includes("getRectOfNodes")) depreciacoes.push(m.text()); });
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false }));
  });
  await page.goto("/app");
  const botao = (name: string) => page.getByRole("button", { name, exact: true });
  await botao("Modelos por área").click();
  await botao("Criar em novo cliente: Expedição").click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(botao("Expedição")).toBeVisible();
  await botao("Enquadrar fluxo").click();

  await botao("Entregar ao cliente").click();
  const link = page.getByTestId("abrir-compartilhado");
  await expect(link).toHaveAttribute("href", /compartilhar#p=/);
  const href = (await link.getAttribute("href"))!;
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();

  const relatorio = page.locator("article.relatorio");
  await expect(relatorio).toBeVisible();
  const nomeFluxo = (await relatorio.locator("h1").first().textContent())!.trim();
  const nomeCliente = (await relatorio.getByTestId("capa").locator("strong").first().textContent())!.trim();
  await expect.poll(() => page.title()).toBe(`${nomeFluxo} — ${nomeCliente}`);

  await page.emulateMedia({ media: "print" });
  const caminho = test.info().outputPath("expedicao.pdf");
  await page.pdf({ path: caminho, preferCSSPageSize: true, printBackground: true });
  const paginas = Number(/Pages:\s+(\d+)/.exec(execFileSync("pdfinfo", [caminho], { encoding: "utf8" }))![1]);
  expect(paginas).toBeLessThanOrEqual(15);
  const texto = execFileSync("pdftotext", ["-layout", caminho, "-"], { encoding: "utf8" }).replace(/[ \t]+/g, " ");
  const comparativo = texto.slice(texto.indexOf("Diferença por atividade"), texto.indexOf("Premissas e metodologia"));
  expect(comparativo.match(/Total \/ mês/g)).toHaveLength(1);
  expect(texto.replace(/\s+/g, " ").match(/Pontuação de 0 a 100/g)).toHaveLength(1);
  for (const valor of ["33.197,40", "30.507,42", "2.689,98"]) expect(texto).toContain(valor);
  await page.emulateMedia({ media: "screen" });

  await page.getByTestId("modelo-operacional").click();
  await expect(page.getByTestId("aviso-sem-custos")).toContainText("Relatório sem valores em R$");
  await expect(page.locator("body")).not.toContainText("compartilhada");

  await page.goto(href);
  await expect(page.getByTestId("aviso-sem-custos")).toContainText("Versão compartilhada sem valores em R$");
  expect(depreciacoes).toEqual([]);
});
