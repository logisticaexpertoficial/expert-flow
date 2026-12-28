import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// F2 entrega ao cliente: link/arquivo só-leitura, relatório de consultoria (PDF), modelos por área,
// boas-vindas e estados vazios. Capturas e PDFs em .smoke/f2/ (fora do git).

const DIR = ".smoke/f2";
const foto = (page: Page, nome: string, fullPage = false) => page.screenshot({ path: `${DIR}/${nome}.png`, fullPage });

async function preparar(page: Page, { dispensar = true, nav = false } = {}) {
  if (dispensar) await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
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

function pdf(caminho: string) {
  const info = execFileSync("pdfinfo", [caminho]).toString();
  const texto = execFileSync("pdftotext", ["-layout", caminho, "-"]).toString();
  return { paginas: Number(/Pages:\s+(\d+)/.exec(info)![1]), texto, info };
}

test("A1: link só-leitura abre sem login, sem banco local e sem nenhum campo editável; .obp e link inválido", async ({ page, browser }) => {
  const erros = vigiarErros(page);
  await preparar(page);
  await abrir(page);
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  const dialogo = page.getByRole("dialog", { name: "Entregar ao cliente" });
  await expect(dialogo).toBeVisible();
  await foto(page, "1-compartilhar-popover");
  // P2: o padrão é "sem valores em R$". Este teste cobre o modo completo (com custos).
  await expect(dialogo.getByTestId("modo-sem-custos")).toBeChecked();
  await dialogo.getByTestId("modo-completo").check();
  const prev = dialogo.getByTestId("abrir-compartilhado");
  await expect(prev).toHaveAttribute("href", /\/compartilhar#p=[A-Za-z0-9_-]+$/);
  const href = (await prev.getAttribute("href"))!;
  const [download] = await Promise.all([page.waitForEvent("download"), dialogo.getByRole("button", { name: "Baixar .obp" }).click()]);
  expect(download.suggestedFilename()).toMatch(/\.obp$/);
  const obp = `${DIR}/compartilhado.obp`;
  await download.saveAs(obp);

  // Navegador "do cliente": contexto novo, sem dados do consultor.
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "pt-BR" });
  const cli = await ctx.newPage();
  const errosCli = vigiarErros(cli);
  await cli.goto(href);
  await expect(cli.getByTestId("selo-somente-leitura")).toHaveText("Somente leitura");
  const artigo = cli.locator("article.relatorio");
  await expect(artigo).toHaveAttribute("data-somente-leitura", "sim");
  await expect(cli.getByTestId("capa-manchete")).toContainText("R$");
  await expect(cli.getByTestId("quadro-executivo")).toContainText("Total (R$/mês)");
  // Nada editável na visão compartilhada.
  await expect(artigo.locator("input, textarea, select, [contenteditable='true']")).toHaveCount(0);
  await expect(cli.locator("textarea, select, [contenteditable='true'], input:not([type='file'])")).toHaveCount(0);
  await expect(cli.getByRole("button", { name: /Excluir|Editar|Renomear|Duplicar|Salvar(?! PDF)/ })).toHaveCount(0);
  // Nenhum armazenamento do app foi criado/alterado no navegador do cliente.
  const armazenamento = await cli.evaluate(async () => ({
    bancos: (await indexedDB.databases()).map((d) => d.name),
    local: Object.keys(localStorage),
  }));
  expect(armazenamento.bancos).not.toContain("ops-blueprint-br");
  expect(armazenamento.local).toEqual([]);
  await foto(cli, "2-compartilhado-capa");
  await foto(cli, "2-compartilhado-completo", true);

  // Arquivo .obp: página vazia → abrir arquivo.
  await cli.goto("/compartilhar");
  await expect(cli.getByRole("heading", { name: "Visão compartilhada" })).toBeVisible();
  await foto(cli, "3-compartilhar-vazio");
  await cli.getByLabel("Arquivo de compartilhamento").setInputFiles(obp);
  await expect(cli.getByTestId("selo-somente-leitura")).toBeVisible();
  await expect(cli.getByTestId("capa")).toBeVisible();

  await cli.evaluate(() => window.dispatchEvent(new HashChangeEvent("hashchange")));
  await expect(cli.getByTestId("capa")).toBeVisible();

  // Link adulterado: mensagem clara, sem quebrar.
  await cli.goto("/compartilhar#p=isto-nao-e-um-pacote");
  await cli.reload();
  await expect(cli.getByTestId("erro-compartilhamento")).toBeVisible();
  await foto(cli, "3-compartilhar-erro");
  expect((await cli.evaluate(async () => (await indexedDB.databases()).map((d) => d.name)))).not.toContain("ops-blueprint-br");
  await ctx.close();
  expect(errosCli).toEqual([]);
  expect(erros).toEqual([]);
});

test("P2: compartilhamento padrão não tem R$ — nem na tela, nem no link, nem no arquivo .obp", async ({ page, browser }) => {
  const erros = vigiarErros(page);
  await preparar(page);
  await abrir(page);
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  const dialogo = page.getByRole("dialog", { name: "Entregar ao cliente" });
  await expect(dialogo.getByTestId("modo-sem-custos")).toBeChecked();
  const previa = dialogo.getByTestId("abrir-compartilhado");
  await expect(previa).toHaveAttribute("href", /\/compartilhar#p=[A-Za-z0-9_-]+$/);
  const href = (await previa.getAttribute("href"))!;
  const [download] = await Promise.all([page.waitForEvent("download"), dialogo.getByRole("button", { name: "Baixar .obp" }).click()]);
  const obp = `${DIR}/compartilhado-sem-custos.obp`;
  await download.saveAs(obp);
  const bruto = JSON.parse(readFileSync(obp, "utf8"));
  expect(bruto.semCustos).toBe(true);
  expect(bruto.cliente.cargos.every((c: { custoHora: number }) => c.custoHora === 0)).toBe(true);
  expect(bruto.cliente.sistemas.every((s: { custoMensal: number; custoPorUso: number | null }) => s.custoMensal === 0 && s.custoPorUso === null)).toBe(true);

  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "pt-BR" });
  const cli = await ctx.newPage();
  await cli.goto(href);
  await expect(cli.getByTestId("selo-somente-leitura")).toBeVisible();
  await expect(cli.getByTestId("aviso-sem-custos")).toBeVisible();
  await expect(cli.getByTestId("horas-resumo")).toBeVisible();
  await expect(cli.getByTestId("tabela-horas")).toBeVisible();
  const texto = await cli.locator("article.relatorio").innerText();
  expect(texto).not.toMatch(/R\$\s?\d/);
  await foto(cli, "2-compartilhado-sem-custos", true);

  // Arquivo .obp aberto pelo cliente: mesma visão, sem R$.
  await cli.goto("/compartilhar");
  await cli.locator("input[type=file]").setInputFiles(obp);
  await expect(cli.getByTestId("aviso-sem-custos")).toBeVisible();
  expect(await cli.locator("article.relatorio").innerText()).not.toMatch(/R\$\s?\d/);
  await ctx.close();
  expect(erros).toEqual([]);
});

test("A2: relatório de consultoria — capa, logos, quadro Atual × Proposto em R$ e horas, oportunidades, avisos e PDF A4", async ({ page }) => {
  const erros = vigiarErros(page);
  await preparar(page);
  await abrir(page);
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  await expect(page.getByTestId("capa")).toBeVisible();
  await expect(page.getByTestId("capa-manchete")).toContainText(/Economia líquida estimada|Custo adicional estimado|Custo atual do processo/);
  await expect(page.getByTestId("capa-sistemas")).toBeVisible();
  const quadro = page.getByTestId("quadro-executivo");
  for (const t of ["Atual", "Proposto", "Total (R$/mês)", "Total (R$/ano)", "Horas de trabalho / mês"]) await expect(quadro).toContainText(t);
  await expect(page.getByTestId("tabela-oportunidades")).toBeVisible();
  await expect(page.getByTestId("relatorio-incompletas").or(page.getByTestId("relatorio-completo"))).toBeVisible();
  await foto(page, "4-relatorio-tela", true);
  await page.emulateMedia({ media: "print" });
  await foto(page, "4-relatorio-print", true);
  const caminho = `${DIR}/relatorio-exemplo.pdf`;
  await page.pdf({ path: caminho, format: "A4", preferCSSPageSize: true, printBackground: true });
  const r = pdf(caminho);
  expect(r.paginas).toBeGreaterThanOrEqual(3);
  expect(r.info).toMatch(/Page size:\s+59[0-9](\.\d+)? x 84[0-9]/); // A4
  for (const t of ["Sumário executivo", "Oportunidades", "Pontos de atenção", "Premissas", "R$", "Gerado com Expert Flow"]) expect(r.texto).toContain(t);
  // Capa sozinha na 1ª página.
  const primeira = execFileSync("pdftotext", ["-f", "1", "-l", "1", "-layout", caminho, "-"]).toString();
  expect(primeira).not.toContain("Comparativo por atividade");
  expect(erros).toEqual([]);
});

test("A3: modelos por área — criar cliente PCP e adicionar Expedição ao cliente aberto; persiste após recarregar", async ({ page }) => {
  const erros = vigiarErros(page);
  await preparar(page, { nav: true });
  await abrir(page);
  await page.getByRole("button", { name: "Modelos por área" }).click();
  const dialogo = page.getByRole("dialog", { name: "Modelos por área" });
  await expect(dialogo).toBeVisible();
  for (const id of ["pcp", "expedicao", "inventario", "devolucoes", "armazem"]) await expect(dialogo.getByTestId(`modelo-${id}`)).toBeVisible();
  await expect(dialogo.getByTestId("modelo-pcp")).toContainText("economia R$");
  await foto(page, "5-modelos-dialogo");
  await dialogo.getByRole("button", { name: "Criar em novo cliente: PCP — do plano à ordem de produção" }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByRole("heading", { name: "PCP — Planejamento e controle da produção" })).toBeVisible();
  await expect(page.getByRole("button", { name: "PCP — do plano à ordem de produção", exact: true })).toBeVisible();
  const cenarios = page.getByRole("group", { name: "Cenário e comparação" });
  await expect(cenarios.getByRole("button", { name: "Atual", exact: true })).toHaveAttribute("aria-pressed", "true");
  await cenarios.getByRole("button", { name: "Atual × Proposto", exact: true }).click();
  await expect(page.getByText("Economia", { exact: false }).first()).toBeVisible();
  await foto(page, "6-modelo-pcp-comparativo");

  await page.getByRole("button", { name: "Modelos por área" }).click();
  await dialogo.getByRole("button", { name: /^Usar em .+: Expedição$/ }).click();
  await expect(page.getByRole("button", { name: "Expedição", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "PCP — Planejamento e controle da produção" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Salvo neste navegador");
  await page.waitForTimeout(600);
  await page.reload();
  // Os dois clientes continuam no seletor (nada sobrescrito).
  await page.getByRole("button", { name: /trocar ou gerenciar clientes/ }).click();
  await expect(page.getByTestId("menu-clientes").getByText("PCP — Planejamento e controle da produção").first()).toBeVisible();
  await expect(page.getByTestId("menu-clientes").getByText("Clínica Exemplo").first()).toBeVisible();
  await page.keyboard.press("Escape");
  expect(erros).toEqual([]);
});

async function novoClienteVazio(page: Page) {
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  await page.getByRole("button", { name: /trocar ou gerenciar clientes/ }).click();
  await page.getByRole("button", { name: "Novo cliente", exact: true }).click();
  const dlg = page.getByRole("dialog", { name: "Definir nome" });
  await dlg.getByLabel("Nome", { exact: true }).fill("Cliente vazio");
  await dlg.getByRole("button", { name: "Confirmar" }).click();
}

test("A4: boas-vindas só em cliente sem desenho, em 3 passos, e some ao dispensar; estado vazio de cliente novo", async ({ page }) => {
  const erros = vigiarErros(page);
  await preparar(page, { dispensar: false });
  await abrir(page);
  // Cliente aberto já tem fluxo desenhado: a faixa não aparece e nada é gravado.
  const faixa = page.getByTestId("boas-vindas");
  await expect(faixa).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("opsbp:boasvindas:v1"))).toBeNull();

  await novoClienteVazio(page);
  await expect(faixa).toBeVisible();
  for (const t of ["Desenhe o Atual", "Crie o Proposto", "Mostre a economia"]) await expect(faixa).toContainText(t);
  const palavras = (await faixa.innerText()).split(/\s+/).filter(Boolean).length;
  // ≤30 s de leitura (~200 palavras/min ⇒ ≤100); a faixa fica bem abaixo disso.
  expect(palavras).toBeLessThanOrEqual(60);
  expect((await faixa.boundingBox())!.height).toBeLessThanOrEqual(56);
  await foto(page, "7-boas-vindas");

  // UX-04: cliente sem fluxo mostra no centro as 3 portas do primeiro fluxo; modelos seguem na navegação.
  const portas = page.getByTestId("portas-primeiro-fluxo");
  await expect(portas).toBeVisible();
  await expect(portas.getByRole("button")).toHaveText(["Desenhar do zero", "Colar texto", "Usar um modelo"]);
  await foto(page, "8-estado-vazio-fluxo");
  await page.getByRole("button", { name: "Modelos por área", exact: true }).click();
  await page.getByRole("dialog", { name: "Modelos por área" }).getByRole("button", { name: /^Usar em .+: Devoluções \(logística reversa\)$/ }).click();
  await expect(page.getByRole("heading", { name: "Cliente vazio", exact: true })).toBeVisible();
  await expect(page.getByTestId("estado-vazio-sem-fluxo")).toHaveCount(0);
  await expect(faixa).toHaveCount(0);
  expect(erros).toEqual([]);
});

test("A4b: Ver exemplo dispensa a faixa de vez", async ({ page }) => {
  const erros = vigiarErros(page);
  await preparar(page, { dispensar: false });
  await abrir(page);
  await novoClienteVazio(page);
  const faixa = page.getByTestId("boas-vindas");
  await faixa.getByRole("button", { name: "Abrir fluxo de exemplo" }).click();
  await expect(faixa).toBeHidden();
  await foto(page, "7-fluxo-exemplo");
  await page.reload();
  await expect(page.getByRole("button", { name: /(Mostrar|Ocultar) navegação/ })).toBeVisible();
  await expect(faixa).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("opsbp:boasvindas:v1"))).toBe("visto");
  expect(erros).toEqual([]);
});

test("A5: tabela e lente consideram subprocessos (armazém de referência, ciclo completo)", async ({ page }) => {
  const erros = vigiarErros(page);
  await preparar(page, { nav: true });
  await abrir(page);
  await page.getByRole("button", { name: "Modelos por área" }).click();
  await page.getByRole("button", { name: "Criar em novo cliente: Armazém de referência — ciclo completo" }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Armazém de referência — ciclo completo" })).toBeVisible();
  await page.getByRole("group", { name: "Cenário e comparação" }).getByRole("button", { name: "Atual", exact: true }).click();
  await page.getByRole("button", { name: "Tabela", exact: true }).click();
  const tabela = page.getByTestId("tabela-fluxo");
  const subs = tabela.locator("tbody tr[data-subprocesso]");
  expect(await subs.count()).toBeGreaterThanOrEqual(4);
  await expect(subs.first()).toContainText("R$");
  await expect(page.getByTestId("contagem-tabela")).toContainText("subprocessos");
  await foto(page, "9-tabela-subprocessos");
  await page.getByLabel("Buscar atividade, cargo ou sistema").fill("zzz");
  await expect(subs).toHaveCount(0);
  await expect(page.getByTestId("contagem-tabela")).toContainText("ocultos pelo filtro");
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await page.getByRole("button", { name: "Tabela", exact: true }).click();
  await expect(page.locator(".react-flow__node-subprocesso").first()).toBeVisible();
  // Lente: o primeiro cargo da lista; algum subprocesso fica em destaque e o resumo conta atividades em subprocessos.
  const lente = page.getByLabel("Ver como cargo");
  const opcoes = await lente.locator("option").allTextContents();
  let achou = false;
  for (const o of opcoes.filter((x) => x.trim() && !/todos|ningu|—/i.test(x))) {
    await lente.selectOption({ label: o });
    const t = (await page.getByTestId("resumo-lente").textContent()) ?? "";
    if (/em subprocessos/.test(t)) { achou = true; break; }
  }
  expect(achou).toBe(true);
  expect(await page.locator('.react-flow__node-subprocesso [data-foco="destaque"]').count()).toBeGreaterThanOrEqual(1);
  await page.waitForTimeout(300);
  await foto(page, "9-lente-subprocessos");
  expect(erros).toEqual([]);
});
