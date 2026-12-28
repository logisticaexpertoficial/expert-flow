import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// Punch 10: Ctrl+Z/Ctrl+Shift+Z globais, pacote do consultor (.obp-consultor), rascunho de prosa livre.
// Capturas em .smoke/punch10/ (fora do git).

const DIR = ".smoke/punch10";
const foto = (page: Page, nome: string) => page.screenshot({ path: `${DIR}/${nome}.png` });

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
// Tira o foco de qualquer campo (o atalho global só vale fora de campos de texto).
const soltarFoco = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
const mod = process.platform === "darwin" ? "Meta" : "Control";

test("P10-1: Ctrl+Z desfaz excluir nó (com conectores) e Ctrl+Shift+Z/Ctrl+Y refazem; recarregar mantém", async ({ page }) => {
  const erros = vigiarErros(page);
  await preparar(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  const nos = await page.locator(".react-flow__node-etapa").count();
  const arestas = await page.locator(".react-flow__edge").count();
  await etapa(page, "conferir").click();
  await page.keyboard.press("Delete");
  await expect(etapa(page, "conferir")).toHaveCount(0);
  expect(await page.locator(".react-flow__edge").count()).toBeLessThan(arestas);
  await soltarFoco(page);
  await page.keyboard.press(`${mod}+z`);
  await expect(etapa(page, "conferir")).toBeVisible();
  await expect(page.locator(".react-flow__node-etapa")).toHaveCount(nos);
  await expect(page.locator(".react-flow__edge")).toHaveCount(arestas);
  await expect(page.getByTestId("aviso-historico")).toContainText("Desfeito");
  await foto(page, "1-desfazer-excluir");
  await page.keyboard.press(`${mod}+Shift+z`);
  await expect(etapa(page, "conferir")).toHaveCount(0);
  await expect(page.getByTestId("aviso-historico")).toContainText("Refeito");
  await page.keyboard.press(`${mod}+z`);
  await expect(etapa(page, "conferir")).toBeVisible();
  await page.keyboard.press("Control+y");
  await expect(etapa(page, "conferir")).toHaveCount(0);
  await page.keyboard.press(`${mod}+z`);
  await expect(etapa(page, "conferir")).toBeVisible();
  // Desfazer também é salvo (IndexedDB): recarregar mostra o nó de volta.
  await page.waitForTimeout(800);
  await page.reload();
  await expect(etapa(page, "conferir")).toBeVisible();
  await expect(page.locator(".react-flow__node-etapa")).toHaveCount(nos);
  // Pilha vazia após recarregar: avisa e não quebra nada.
  await soltarFoco(page);
  await page.keyboard.press(`${mod}+z`);
  await expect(page.getByTestId("aviso-historico")).toContainText("Nada para desfazer");
  expect(erros).toEqual([]);
});

test("P10-2: Ctrl+Z dentro de campo de texto é do campo; fora dele desfaz a edição inteira de uma vez", async ({ page }) => {
  const erros = vigiarErros(page);
  await preparar(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  const card = etapa(page, "conferir");
  await expect(card).toContainText("15 min");
  await card.click();
  await page.getByTestId("abrir-edicao-rapida").click();
  const rapida = page.getByRole("dialog", { name: /^Edição rápida/ });
  const campo = rapida.getByRole("textbox", { name: "Tempo (min)" });
  await expect(campo).toBeVisible();
  await campo.fill("");
  await campo.pressSequentially("45", { delay: 40 });
  await expect(card).toContainText("45 min");
  // Dentro do campo o Ctrl+Z é do próprio campo: o atalho global não roda (sem aviso de histórico).
  await campo.press(`${mod}+z`);
  await page.waitForTimeout(200);
  await expect(page.getByTestId("aviso-historico")).toHaveText("");
  await campo.fill("45");
  await campo.press("Enter");
  await expect(rapida).toBeHidden();
  await expect(card).toContainText("45 min");
  await soltarFoco(page);
  // Fora do campo: um Ctrl+Z desfaz a digitação inteira (teclas agrupadas), não letra por letra.
  await page.keyboard.press(`${mod}+z`);
  await expect(page.getByTestId("aviso-historico")).toContainText("Desfeito");
  await expect(card).toContainText("15 min");
  await page.keyboard.press(`${mod}+Shift+z`);
  await expect(card).toContainText("45 min");
  expect(erros).toEqual([]);
});

test("P10-3: Ctrl+Z desfaz 'Aplicar sugestão' e Ctrl+Shift+Z reaplica", async ({ page }) => {
  const erros = vigiarErros(page);
  await preparar(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  await page.getByRole("button", { name: "Mostrar painel do fluxo" }).click();
  await page.getByText("Análise e sugestões", { exact: true }).click();
  const sec = page.getByTestId("sugestoes-automacao");
  const item = sec.locator("li[data-estado='disponivel']").first();
  const id = (await item.getAttribute("data-sugestao"))!;
  await item.getByRole("button", { name: /^Aplicar sugestão/ }).click();
  const li = sec.locator(`li[data-sugestao="${id}"]`);
  await expect(li).toHaveAttribute("data-estado", "aplicada");
  expect(await sec.locator("li").count()).toBeLessThanOrEqual(6);
  await page.keyboard.press(`${mod}+z`);
  await expect(li).toHaveAttribute("data-estado", "disponivel");
  await page.keyboard.press(`${mod}+Shift+z`);
  await expect(li).toHaveAttribute("data-estado", "aplicada");
  await foto(page, "2-refazer-sugestao");
  expect(erros).toEqual([]);
});

test("P10-4: pacote do consultor — exporta Meus modelos + marca, importa em outro navegador, repetido não duplica", async ({ page, browser }) => {
  const erros = vigiarErros(page);
  await preparar(page, { nav: true });
  await abrir(page);
  // Marca do consultor (vai junto no pacote).
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  const editor = page.getByTestId("editor-marca");
  await editor.locator("summary").click();
  await editor.getByLabel("Seu nome").fill("Ana Souza");
  await editor.getByLabel("Empresa").fill("Souza Consultoria");
  await editor.getByRole("button", { name: "Salvar marca" }).click();
  await expect(editor.getByRole("status")).toHaveText("Marca salva neste navegador.");
  await page.goBack();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.getByRole("button", { name: /^Salvar fluxo .* como modelo$/ }).first().click();
  const nome = page.getByRole("dialog", { name: "Definir nome" });
  await nome.getByLabel("Nome", { exact: true }).fill("Modelo do pacote");
  await nome.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Meus modelos" })).toBeVisible();
  await page.getByRole("button", { name: "Modelos por área" }).click();
  const dlg = page.getByRole("dialog", { name: "Modelos por área" });
  await expect(dlg.getByTestId("modelo-usuario").filter({ hasText: "Modelo do pacote" })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), dlg.getByRole("button", { name: "Exportar pacote" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^consultor-\d{4}-\d{2}-\d{2}\.obp-consultor$/);
  const arquivo = `${DIR}/pacote.obp-consultor`;
  await download.saveAs(arquivo);
  const conteudo = JSON.parse(readFileSync(arquivo, "utf8"));
  expect(conteudo.tipo).toBe("pacote-consultor");
  expect(conteudo.modelos.length).toBe(1);
  expect(JSON.stringify(conteudo)).toContain("Ana Souza");
  await expect(dlg.getByTestId("pacote-status")).toContainText("Pacote exportado: 1 modelo + sua marca");
  await foto(page, "3-pacote-exportado");

  // Outro navegador (IndexedDB vazio): importa e o modelo aparece; importar de novo não duplica.
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "pt-BR", acceptDownloads: true });
  const outra = await ctx.newPage();
  const errosB = vigiarErros(outra);
  await preparar(outra, { nav: true });
  await abrir(outra);
  await outra.getByRole("button", { name: "Modelos por área" }).click();
  const dlgB = outra.getByRole("dialog", { name: "Modelos por área" });
  await expect(dlgB.getByTestId("modelo-usuario")).toHaveCount(0);
  await dlgB.getByTestId("arquivo-pacote-consultor").setInputFiles(arquivo);
  await expect(dlgB.getByTestId("pacote-status")).toContainText("1 modelo novo");
  await expect(dlgB.getByTestId("pacote-status")).toContainText("marca");
  await expect(dlgB.getByTestId("modelo-usuario").filter({ hasText: "Modelo do pacote" })).toBeVisible();
  await foto(outra, "4-pacote-importado");
  await dlgB.getByTestId("arquivo-pacote-consultor").setInputFiles(arquivo);
  await expect(dlgB.getByTestId("pacote-status")).toContainText("já existia");
  await expect(dlgB.getByTestId("modelo-usuario")).toHaveCount(1);
  // Arquivo errado: mensagem clara, nada muda.
  await dlgB.getByTestId("arquivo-pacote-consultor").setInputFiles({ name: "x.obp-consultor", mimeType: "application/json", buffer: Buffer.from("{nao é json") });
  await expect(dlgB.getByTestId("pacote-status")).toContainText(/não|inválid/i);
  await expect(dlgB.getByTestId("modelo-usuario")).toHaveCount(1);
  // Persiste após recarregar.
  await outra.reload();
  await outra.getByRole("button", { name: "Modelos por área" }).click();
  await expect(outra.getByRole("dialog", { name: "Modelos por área" }).getByTestId("modelo-usuario").filter({ hasText: "Modelo do pacote" })).toBeVisible();
  // A marca importada aparece na capa do relatório do outro navegador.
  await outra.getByRole("button", { name: "Fechar modelos" }).click();
  await expect(outra.getByRole("dialog", { name: "Modelos por área" })).toBeHidden();
  await outra.getByRole("button", { name: "Entregar ao cliente" }).click();
  await outra.getByRole("link", { name: "Relatório para o cliente" }).click();
  await expect(outra.getByTestId("capa-marca")).toContainText("Ana Souza · Souza Consultoria");
  expect(errosB).toEqual([]);
  await ctx.close();
  expect(erros).toEqual([]);
});

test("P10-5: rascunho a partir de texto corrido (parágrafos) gera fluxo com decisão, sem rede", async ({ page }) => {
  const erros = vigiarErros(page);
  const externos: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.hostname !== "localhost") externos.push(r.url());
  });
  await preparar(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);
  await page.getByRole("button", { name: "Rascunho a partir de texto" }).click();
  const dlg = page.getByRole("dialog", { name: "Rascunho a partir de texto" });
  await dlg.getByLabel("Processo em texto").fill(
    "Recebimento no CD\n\nQuando o caminhão chega na doca, o conferente confere a nota fiscal. Isso acontece umas 300 vezes por mês e leva uns 15 minutos.\nDepois a gente lança a nota no ERP, cerca de 10 min. Em seguida confere os volumes contra a nota (20 minutos).\nSe houver divergência, a gente registra a ocorrência e avisa o comprador por e-mail, o que leva meia hora. Caso contrário, armazena no endereço em uns 12 minutos.\nPor fim o sistema envia a confirmação automática ao fornecedor.",
  );
  await expect(dlg.getByTestId("resumo-rascunho")).toContainText("1 decisão");
  await expect(dlg.getByTestId("previa-rascunho")).toContainText("Há divergência?");
  await expect(dlg.getByTestId("previa-rascunho")).toContainText(/conferente confere a nota fiscal/i);
  await foto(page, "5-rascunho-prosa-previa");
  await dlg.getByRole("radio", { name: /Novo fluxo/ }).check();
  await dlg.getByRole("button", { name: "Gerar rascunho" }).click();
  await expect(dlg).toBeHidden();
  await expect(page.locator(".react-flow__node-decisao")).toHaveCount(1);
  await expect(page.getByText("Lança a nota no ERP").first()).toBeVisible();
  await foto(page, "6-rascunho-prosa-fluxo");
  // Ctrl+Z desfaz a criação do rascunho inteiro (volta ao fluxo anterior).
  await soltarFoco(page);
  await page.keyboard.press(`${mod}+z`);
  await expect(page.locator(".react-flow__node-decisao")).toHaveCount(0);
  await expect(etapa(page, "conferir")).toBeVisible();
  expect(externos).toEqual([]);
  expect(erros).toEqual([]);
});
