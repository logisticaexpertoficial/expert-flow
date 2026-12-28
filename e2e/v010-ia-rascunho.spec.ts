import { expect, test, type Page } from "@playwright/test";

// v0.10.0 — IA opcional no Rascunho, com o OpenRouter simulado (nenhuma chamada real). Capturas em .smoke/v010/.
const foto = (page: Page, nome: string) => page.screenshot({ path: `.smoke/v010/${nome}.png` });
const RELATO = "oi! o conferente separa o pedido, leva uns 15 minutos, são 200 por dia. aí confere, custa R$ 1.200,00 por mês. se tiver erro volta pra separação, senão carrega o caminhão";
const acao = (texto: string, extra = {}) => ({ texto, responsavel: null, tempo: null, volume: null, voltaAoPasso: null, ...extra });
const RESPOSTA = {
  titulo: "Expedição",
  passos: [
    { tipo: "acao", acao: acao("Separar pedido", { responsavel: "conferente", tempo: { valor: 15, unidade: "min", trecho: "uns 15 minutos" }, volume: { valor: 200, unidade: "dia", trecho: "200 por dia" } }) },
    { tipo: "acao", acao: acao("Conferir pedido", { tempo: { valor: 99, unidade: "min", trecho: "99 minutos" } }) },
    { tipo: "decisao", pergunta: "Há erro?", sim: [acao("", { voltaAoPasso: 1 })], nao: [acao("Carregar caminhão")] },
  ],
  perguntas: ["Quem carrega o caminhão?"],
};

async function preparar(page: Page, { tamanho = [1440, 900], responder = async () => ({ status: 200, json: { choices: [{ finish_reason: "stop", message: { content: JSON.stringify(RESPOSTA) } }] } }) }: { tamanho?: number[]; responder?: () => Promise<{ status: number; json: unknown }> } = {}) {
  const pedidos: { url: string; corpo: string; chave?: string }[] = [];
  const erros: string[] = [];
  page.on("console", (m) => m.type() === "error" && /Content Security|Refused/.test(m.text()) && erros.push(m.text()));
  await page.setViewportSize({ width: tamanho[0], height: tamanho[1] });
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  await page.route("https://openrouter.ai/**", async (rota) => {
    const url = new URL(rota.request().url());
    if (url.pathname === "/auth") {
      const volta = new URL(url.searchParams.get("callback_url")!);
      volta.searchParams.set("code", "codigo-teste");
      volta.searchParams.set("state", url.searchParams.get("state")!);
      return rota.fulfill({ contentType: "text/html", body: `<a href="${volta.toString().replace(/&/g, "&amp;")}">Autorizar</a>` });
    }
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    if (rota.request().method() === "OPTIONS") return rota.fulfill({ status: 204, headers: cors });
    pedidos.push({ url: url.pathname, corpo: rota.request().postData() ?? "", chave: rota.request().headers().authorization });
    if (url.pathname.endsWith("/auth/keys")) return rota.fulfill({ json: { key: "sk-or-teste" }, headers: cors });
    return rota.fulfill({ ...(await responder()), headers: cors });
  });
  await page.goto("/app");
  if ((page.viewportSize()?.width ?? 0) <= 640) await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  return { pedidos, erros };
}
async function abrirRascunho(page: Page) {
  if ((page.viewportSize()?.width ?? 0) < 640) await page.getByRole("button", { name: "Mais elementos" }).click();
  await page.getByRole("button", { name: "Rascunho a partir de texto", exact: true }).click();
  await page.getByLabel("Processo em texto").fill(RELATO);
}
async function conectar(page: Page) {
  await abrirRascunho(page);
  await page.getByTestId("ia-rascunho").getByRole("button", { name: "Conectar IA" }).click();
  await page.getByRole("link", { name: "Autorizar" }).click();
  await expect(page.getByRole("button", { name: "Organizar com IA" })).toBeVisible();
}

test("conectar, revisar o envio, organizar, conferir e gerar", async ({ page }) => {
  const { pedidos, erros } = await preparar(page);
  await abrirRascunho(page);
  await foto(page, "1-desconectada");
  expect(pedidos).toHaveLength(0);
  await page.getByTestId("ia-rascunho").getByRole("button", { name: "Conectar IA" }).click();
  await page.getByRole("link", { name: "Autorizar" }).click();
  // Volta com o texto que estava lá, sem o código no endereço e com a chave só na sessão.
  const campo = page.getByLabel("Processo em texto");
  await expect(campo).toHaveValue(RELATO);
  expect(new URL(page.url()).search).toBe("");
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain("sk-or-teste");
  await page.getByRole("button", { name: "Organizar com IA" }).click();
  await expect(page.getByTestId("ia-envio")).toContainText("(valor oculto)");
  await foto(page, "2-envio");
  expect(pedidos).toHaveLength(1);
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(campo).toHaveValue(/1\. Separar pedido \[conferente\] \(15 min, 200x por dia\)/);
  expect(pedidos[1].chave).toBe("Bearer sk-or-teste");
  expect(pedidos[1].corpo).not.toContain("1.200");
  await expect(campo).not.toHaveValue(/99/);
  const resultado = page.getByTestId("ia-resultado");
  await expect(resultado).toContainText("1 informação foi descartada");
  await expect(resultado).toContainText("Quem carrega o caminhão?");
  await expect(page.getByTestId("previa-rascunho")).toContainText("volta ao passo 1");
  await foto(page, "3-organizado");
  await page.getByRole("button", { name: "Voltar ao meu texto" }).click();
  await expect(campo).toHaveValue(RELATO);
  await page.getByRole("button", { name: "Organizar com IA" }).click();
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(campo).toHaveValue(/Separar pedido/);
  await page.getByRole("button", { name: "Gerar rascunho" }).click();
  await expect(page.locator(".react-flow__node-etapa").filter({ hasText: "Carregar caminhão" })).toBeVisible();
  await page.waitForTimeout(400);
  await foto(page, "4-desenho");
  expect(erros).toEqual([]);
});

test("sem crédito avisa e preserva o texto; chave recusada desconecta; desconectar apaga a chave", async ({ page }) => {
  let status = 402;
  await preparar(page, { responder: async () => ({ status, json: { error: { code: status } } }) });
  await conectar(page);
  const ia = page.getByTestId("ia-rascunho");
  await page.getByRole("button", { name: "Organizar com IA" }).click();
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(ia.getByRole("alert")).toContainText("sem crédito");
  await expect(page.getByLabel("Processo em texto")).toHaveValue(RELATO);
  status = 401;
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(ia.getByRole("alert")).toContainText("Conecte de novo");
  await expect(page.getByTestId("ia-rascunho").getByRole("button", { name: "Conectar IA" })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).not.toContain("sk-or-teste");
});

test("cancelar durante o envio não troca o texto", async ({ page }) => {
  await preparar(page, { responder: async () => { await new Promise((r) => setTimeout(r, 1500)); return { status: 200, json: { choices: [{ message: { content: JSON.stringify(RESPOSTA) } }] } }; } });
  await conectar(page);
  await page.getByRole("button", { name: "Organizar com IA" }).click();
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Organizando…" })).toBeDisabled();
  await page.getByTestId("ia-rascunho").getByRole("button", { name: "Cancelar" }).click();
  await page.waitForTimeout(2000);
  await expect(page.getByLabel("Processo em texto")).toHaveValue(RELATO);
  await expect(page.getByTestId("ia-resultado")).toHaveCount(0);
});

test("lembrar guarda a conexão; endereço com código de outra origem é ignorado", async ({ page }) => {
  const { pedidos } = await preparar(page);
  await page.goto("/app?code=intruso");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(pedidos).toHaveLength(0);
  await abrirRascunho(page);
  await page.getByLabel("Lembrar neste aparelho").check();
  await page.getByTestId("ia-rascunho").getByRole("button", { name: "Conectar IA" }).click();
  await page.getByRole("link", { name: "Autorizar" }).click();
  await expect(page.getByRole("button", { name: "Desconectar" })).toBeVisible();
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await abrirRascunho(page);
  await expect(page.getByRole("button", { name: "Organizar com IA" })).toBeVisible();
});

test("celular: a ajuda da IA cabe na tela", async ({ page }) => {
  await preparar(page, { tamanho: [390, 844] });
  await conectar(page);
  await page.getByRole("button", { name: "Organizar com IA" }).click();
  await page.getByTestId("ia-rascunho").scrollIntoViewIfNeeded();
  await foto(page, "5-celular-envio");
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(page.getByTestId("ia-resultado")).toBeVisible();
  await page.getByTestId("ia-resultado").scrollIntoViewIfNeeded();
  await foto(page, "6-celular-resultado");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
