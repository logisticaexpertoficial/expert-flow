import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { gerarPngRuido } from "./png";

// F3: rascunho a partir de texto, sugestões de automação, "Salvar como modelo", marca do consultor +
// gráfico na capa, link longo → .obp/link leve, tabela abre subprocesso, duplo clique e chrome (H).
// Capturas e PDF em .smoke/f3/ (fora do git).

const DIR = ".smoke/f3";
const foto = (page: Page, nome: string, fullPage = false) => page.screenshot({ path: `${DIR}/${nome}.png`, fullPage });

async function preparar(page: Page, { nav = false } = {}) {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  if (nav) await page.addInitScript(() => localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false })));
}

function vigiarErros(page: Page) {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  return erros;
}

async function abrir(page: Page) {
  await page.goto("/app");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(300);
}

const etapa = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);

test("F3-1: rascunho a partir de texto — prévia ao vivo, novo fluxo, acrescentar e substituir só com confirmação", async ({ page }) => {
  const erros = vigiarErros(page);
  await preparar(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  const antes = await page.locator(".react-flow__node").count();
  await page.getByRole("button", { name: "Rascunho a partir de texto" }).click();
  const dlg = page.getByRole("dialog", { name: "Rascunho a partir de texto" });
  await expect(dlg).toBeVisible();
  await dlg.getByRole("button", { name: "Usar exemplo" }).click();
  await expect(dlg.getByTestId("resumo-rascunho")).toContainText(/\d+ atividades · 1 decisão/);
  await expect(dlg.getByTestId("previa-rascunho")).toContainText("Sim:");
  await foto(page, "1-rascunho-previa");

  // Substituir: 1º clique só avisa, nada muda; cancelar preserva tudo.
  await dlg.getByRole("radio", { name: /Substituir o/ }).check();
  await dlg.getByRole("button", { name: "Gerar rascunho" }).click();
  await expect(dlg.getByRole("alert")).toContainText("Isto apaga");
  await expect(dlg.getByRole("button", { name: "Confirmar substituição" })).toBeVisible();
  await foto(page, "2-rascunho-confirmar-substituir");
  await dlg.getByRole("button", { name: "Cancelar" }).click();
  await expect(dlg).toBeHidden();
  await expect(page.locator(".react-flow__node")).toHaveCount(antes);

  // Acrescentar: mantém o que existia e soma o rascunho.
  await page.getByRole("button", { name: "Rascunho a partir de texto" }).click();
  await dlg.getByRole("button", { name: "Usar exemplo" }).click();
  await dlg.getByRole("radio", { name: /Acrescentar ao/ }).check();
  await dlg.getByRole("button", { name: "Gerar rascunho" }).click();
  await expect(dlg).toBeHidden();
  await expect(etapa(page, "conferir")).toBeVisible();
  expect(await page.locator(".react-flow__node").count()).toBeGreaterThan(antes);
  // O que existia continua (acrescentar nunca apaga).
  for (const id of ["receber", "conferir"]) await expect(etapa(page, id)).toBeVisible();

  // Novo fluxo [RASCUNHO]: abre o desenho gerado.
  await page.getByRole("button", { name: "Rascunho a partir de texto" }).click();
  await dlg.getByLabel("Processo em texto").fill("Pedido\n1. Receber pedido por e-mail (5 min, 10 por dia)\n2. Se faltar estoque, avisar o cliente\n3. Senão, separar pedido (15 min)\n4. Emitir nota no ERP (3 min)");
  await expect(dlg.getByTestId("resumo-rascunho")).toContainText("1 decisão");
  await dlg.getByRole("radio", { name: /Novo fluxo/ }).check();
  await dlg.getByRole("button", { name: "Gerar rascunho" }).click();
  await expect(dlg).toBeHidden();
  await expect(page.locator(".react-flow__node-decisao")).toHaveCount(1);
  await expect(page.getByText("Receber pedido por e-mail").first()).toBeVisible();
  await foto(page, "3-rascunho-novo-fluxo");
  expect(erros).toEqual([]);
});

test("F3-2: sugestões de automação — aplicar no Proposto marca o card e desfazer volta ao original", async ({ page }) => {
  const erros = vigiarErros(page);
  await preparar(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  await page.getByRole("button", { name: "Mostrar painel do fluxo" }).click();
  await page.getByText("Análise e sugestões", { exact: true }).click();
  const sec = page.getByTestId("sugestoes-automacao");
  await expect(sec).toBeVisible();
  const item = sec.locator("li[data-estado='disponivel']").first();
  const id = (await item.getAttribute("data-sugestao"))!;
  await expect(item).toContainText("/mês");
  await foto(page, "4-sugestoes-painel");
  await item.getByRole("button", { name: /^Aplicar sugestão/ }).click();
  const li = sec.locator(`li[data-sugestao="${id}"]`);
  await expect(li).toHaveAttribute("data-estado", "aplicada");
  await li.getByRole("button", { name: "Ver", exact: true }).click();
  await expect(page.locator(".react-flow__node [data-testid='marca-sugestao']").first()).toBeVisible();
  await foto(page, "5-sugestao-aplicada-proposto");
  await page.getByRole("button", { name: "Mostrar painel do fluxo" }).or(page.getByRole("button", { name: "Fechar painel" })).first().click();
  if (!(await sec.isVisible())) await page.getByRole("button", { name: "Mostrar painel do fluxo" }).click();
  if (!(await sec.isVisible())) await page.getByText("Análise e sugestões", { exact: true }).click();
  await sec.locator(`li[data-sugestao="${id}"]`).getByRole("button", { name: /^Desfazer sugestão/ }).click();
  await expect(sec.locator(`li[data-sugestao="${id}"]`)).toHaveAttribute("data-estado", "disponivel");
  await expect(page.locator(".react-flow__node [data-testid='marca-sugestao']")).toHaveCount(0);
  expect(erros).toEqual([]);
});

test("E: salvar fluxo como modelo → aparece em Meus modelos, persiste e cria cliente novo", async ({ page }) => {
  const erros = vigiarErros(page);
  await preparar(page, { nav: true });
  await abrir(page);
  await page.getByRole("button", { name: /^Salvar fluxo .* como modelo$/ }).first().click();
  const nome = page.getByRole("dialog", { name: "Definir nome" });
  await nome.getByLabel("Nome", { exact: true }).fill("Meu modelo de teste");
  await nome.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Meus modelos" })).toBeVisible();
  await page.waitForTimeout(400);
  await page.reload();
  await page.getByRole("button", { name: "Modelos por área" }).click();
  const dlg = page.getByRole("dialog", { name: "Modelos por área" });
  const meu = dlg.getByTestId("modelo-usuario").filter({ hasText: "Meu modelo de teste" });
  await expect(meu).toBeVisible();
  await foto(page, "6-meus-modelos");
  await meu.getByRole("button", { name: "Criar em novo cliente: Meu modelo de teste" }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(dlg).toBeHidden();
  await expect(page.getByRole("heading", { name: "Meu modelo de teste" })).toBeVisible();
  const atividade = page.locator('.react-flow__node-etapa[data-id="receber"]');
  await expect(atividade).toBeVisible();
  await expect(atividade.locator(':is([data-testid="titulo-caixa"], [data-testid="titulo-distante"]):visible')).toHaveText("Receber guias");
  await foto(page, "6b-cliente-de-meu-modelo");
  // O cliente original continua lá (no seletor de clientes).
  await page.getByRole("button", { name: /trocar ou gerenciar clientes/ }).click();
  await expect(page.getByTestId("menu-clientes").getByText("Clínica Exemplo").first()).toBeVisible();
  await page.keyboard.press("Escape");
  expect(erros).toEqual([]);
});

test("A+B+C: marca do consultor e gráfico na capa (tela e PDF); link longo → .obp primário + link leve", async ({ page, browser }) => {
  const erros = vigiarErros(page);
  await preparar(page);
  await abrir(page);
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  await expect(page.getByTestId("capa")).toBeVisible();
  await expect(page.getByTestId("capa-marca")).toHaveCount(0);
  await expect(page.getByTestId("capa-grafico")).toBeVisible();
  await expect(page.getByTestId("capa-grafico").locator("rect[data-cenario='proposto']").first()).toBeVisible();
  const editor = page.getByTestId("editor-marca");
  await editor.locator("summary").click();
  await editor.getByLabel("Seu nome").fill("Ana Souza");
  await editor.getByLabel("Empresa").fill("Souza Consultoria");
  await editor.getByLabel("Contato").fill("ana@souza.com.br");
  await editor.getByLabel("Arquivo do logo da sua marca").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: gerarPngRuido(400, 400) });
  await editor.getByRole("button", { name: "Salvar marca" }).click();
  await expect(editor.getByRole("status")).toHaveText("Marca salva neste navegador.");
  await expect(page.getByTestId("capa-marca")).toContainText("Ana Souza · Souza Consultoria · ana@souza.com.br");
  await expect(page.getByTestId("capa-marca-topo").locator("img")).toBeVisible();
  await foto(page, "7-capa-marca-grafico");
  await page.emulateMedia({ media: "print" });
  await expect(editor).toBeHidden();
  const caminho = `${DIR}/relatorio-marca.pdf`;
  await page.pdf({ path: caminho, format: "A4", preferCSSPageSize: true, printBackground: true });
  const primeira = execFileSync("pdftotext", ["-f", "1", "-l", "1", "-layout", caminho, "-"]).toString();
  expect(primeira).toContain("Ana Souza");
  expect(primeira).toContain("Souza Consultoria");
  expect(primeira).toContain("ana@souza.com.br");
  expect(primeira).toContain("CUSTO MENSAL");
  expect(primeira).toContain("EQUIPAMENTOS ENVOLVIDOS");
  expect(primeira).not.toContain("Comparativo por atividade"); // capa (com gráfico) ainda cabe sozinha na 1ª página
  const segunda = execFileSync("pdftotext", ["-f", "2", "-l", "2", "-layout", caminho, "-"]).toString();
  expect(segunda).toContain("Sumário executivo");
  expect(segunda).not.toMatch(/Preparado por/);
  await page.emulateMedia({ media: "screen" });

  // Compartilhar: logo pesado ⇒ link longo; .obp vira o principal e o link leve cabe.
  await page.goBack();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  const d = page.getByRole("dialog", { name: "Entregar ao cliente" });
  await d.getByTestId("modo-completo").check(); // P2: o padrão é sem R$; aqui o teste cobre o gráfico da capa (R$).
  const longo = d.getByTestId("compartilhar-longo");
  await expect(longo).toBeVisible();
  const botoes = longo.getByRole("button");
  await expect(botoes.first()).toHaveText("Baixar .obp");
  const azul = "rgb(37, 99, 235)";
  expect(await botoes.first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(azul);
  expect(await botoes.first().evaluate((el) => getComputedStyle(el).color)).toBe("rgb(255, 255, 255)");
  await expect(d.getByTestId("copiar-link-leve")).toBeVisible();
  await expect(longo).toContainText("Link leve: sem logos");
  await foto(page, "8-compartilhar-longo");
  const [download] = await Promise.all([page.waitForEvent("download"), botoes.first().click()]);
  const obp = `${DIR}/com-marca.obp`;
  await download.saveAs(obp);
  expect(readFileSync(obp, "utf8").length).toBeGreaterThan(1000);

  // Navegador do cliente abre o .obp e vê a marca do consultor na capa.
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "pt-BR" });
  const cli = await ctx.newPage();
  await cli.goto("/compartilhar");
  await cli.getByLabel("Arquivo de compartilhamento").setInputFiles(obp);
  await expect(cli.getByTestId("capa-marca")).toContainText("Ana Souza");
  await expect(cli.getByTestId("capa-grafico")).toBeVisible();
  await foto(cli, "9-cliente-capa-marca");
  await ctx.close();
  expect(erros).toEqual([]);
});

test("F: na tabela, o subprocesso abre o fluxo dele e há botão para voltar ao fluxo pai", async ({ page }) => {
  const erros = vigiarErros(page);
  await preparar(page, { nav: true });
  await abrir(page);
  await page.getByRole("button", { name: "Modelos por área" }).click();
  await page.getByRole("button", { name: "Criar em novo cliente: Armazém de referência — ciclo completo" }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Atual", exact: true }).click();
  await page.getByRole("button", { name: "Tabela", exact: true }).click();
  const tabela = page.getByTestId("tabela-fluxo");
  const sub = tabela.locator("tbody tr[data-subprocesso]").first();
  const botao = sub.getByRole("button", { name: /^Abrir subprocesso / });
  const rotulo = (await botao.getAttribute("aria-label"))!.replace("Abrir subprocesso ", "");
  await botao.click();
  const voltar = page.getByTestId("voltar-fluxo-pai");
  await expect(voltar).toBeVisible();
  await expect(page.getByTestId("tabela-fluxo")).toBeVisible();
  await expect(page.getByTestId("tabela-fluxo").locator("tbody tr").first()).toBeVisible();
  await foto(page, "10-tabela-subprocesso-aberto");
  expect(rotulo.length).toBeGreaterThan(0);
  await voltar.click();
  await expect(voltar).toHaveCount(0);
  await expect(page.getByTestId("tabela-fluxo").locator("tbody tr[data-subprocesso]").first()).toBeVisible();
  expect(erros).toEqual([]);
});

test("D: duplo clique renomeia no card; clique no painel não inicia a edição", async ({ page }) => {
  const erros = vigiarErros(page);
  await preparar(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  const painel = page.getByRole("complementary", { name: "Painel lateral" });
  const ed = page.getByRole("textbox", { name: "Nome da atividade no cartão" });
  // Selecionar o card e clicar longe dele, no painel, não inicia a edição.
  await etapa(page, "conferir").click();
  await expect(painel).toBeVisible();
  const caixa = (await painel.boundingBox())!;
  await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height - 40);
  await page.waitForTimeout(200);
  await expect(ed).toHaveCount(0);
  await page.getByRole("button", { name: "Fechar painel" }).click();
  await expect(painel).toHaveCount(0);
  await etapa(page, "conferir").dblclick();
  await expect(ed).toBeVisible();
  await foto(page, "11-duplo-clique-renomear");
  expect(erros).toEqual([]);
});

test("H: com painéis fechados, 10 controles persistentes e canvas ≥ 90% (1440×900 e 1920×1080)", async ({ page }) => {
  const erros = vigiarErros(page);
  await preparar(page);
  const res: string[] = [];
  for (const [w, h] of [[1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    await abrir(page);
    // O aviso eventual é dispensável; o limite continua igual após dispensá-lo.
    const dispensar = page.getByRole("button", { name: "Dispensar aviso", exact: true });
    if (await dispensar.isVisible()) await dispensar.click();
    const m = await page.evaluate(() => {
      const rf = document.querySelector(".react-flow")!.getBoundingClientRect();
      const visivel = (el: Element) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && (el as HTMLElement).offsetParent !== null;
      };
      const controles = [...document.querySelectorAll("button, a[href], select, input:not([type=hidden]), summary, [role=button]")]
        .filter(visivel)
        .filter((el) => !el.closest(".react-flow, .react-flow__panel"))
      // Gente/Equipamentos/Sistemas no topo são contexto do cliente (v0.5.4+), medidos à parte.
      .filter((el) => !el.closest("[data-contexto-cliente]"))
        .map((el) => el.getAttribute("aria-label") || (el as HTMLElement).innerText.trim());
      const contexto = [...document.querySelectorAll("[data-contexto-cliente] button")].filter(visivel).length;
    return { razao: (rf.width * rf.height) / (innerWidth * innerHeight), controles, contexto };
    });
    res.push(`${w}x${h}: canvas ${(m.razao * 100).toFixed(1)}% · ${m.controles.length} controles: ${m.controles.join(" | ")}`);
    expect(m.razao).toBeGreaterThanOrEqual(0.9);
    expect(m.controles).toHaveLength(10);
    expect(m.controles).toContainEqual(expect.stringMatching(/^Sugestões \(\d+\)$/));
    expect(m.controles).not.toContain("Estado do Proposto");
    expect(m.controles).toContain("Clínica Exemplo");
    expect(m.contexto).toBe(3);
    await foto(page, `12-chrome-${w}x${h}`);
  }
  console.log("MEDICAO_H " + res.join(" || "));
  // Entregar (link curto, sem marca): "Copiar link" é o principal e é de fato azul com texto branco.
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  const principal = page.getByRole("dialog", { name: "Entregar ao cliente" }).getByRole("button", { name: "Copiar link" });
  await expect(principal).toBeEnabled();
  expect(await principal.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(37, 99, 235)");
  expect(erros).toEqual([]);
});

test("R10: texto acima de 10.000 caracteres não é cortado — aviso, contador e Gerar bloqueado", async ({ page }) => {
  const erros = vigiarErros(page);
  await preparar(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  await page.getByRole("button", { name: "Rascunho a partir de texto" }).click();
  const dlg = page.getByRole("dialog", { name: "Rascunho a partir de texto" });
  const caixa = dlg.getByLabel("Processo em texto");
  const linhas = Array.from({ length: 400 }, (_, i) => `${i + 1}. Conferir lote ${i + 1} (10 min, 100x/mês)`).join("\n");
  expect(linhas.length).toBeGreaterThan(10_000);
  await caixa.fill(linhas);
  expect(await caixa.inputValue()).toHaveLength(linhas.length);
  await expect(dlg.getByTestId("contador-rascunho")).toContainText("Nada foi cortado");
  await expect(dlg.getByRole("button", { name: "Gerar rascunho" })).toBeDisabled();
  await caixa.fill(linhas.slice(0, 2000));
  await expect(dlg.getByTestId("contador-rascunho")).toContainText("/ 10.000 caracteres");
  await expect(dlg.getByRole("button", { name: "Gerar rascunho" })).toBeEnabled();
  expect(erros).toEqual([]);
});
