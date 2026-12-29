import { expect, test, type Page } from "@playwright/test";
import { criarElemento } from "../src/lib/elementos";
import { criarCliente, criarFluxo } from "../src/lib/operacoes";
import { VERSAO_DADOS } from "../src/lib/tipos";

test.use({ viewport: { width: 1366, height: 850 } });

function lerIndexedDB(page: Page) {
  return page.evaluate(async () => {
    const bancos = await indexedDB.databases();
    return Promise.all(bancos.map(({ name, version }) => new Promise((resolve, reject) => {
      const abrir = indexedDB.open(name!, version);
      abrir.onerror = () => reject(abrir.error);
      abrir.onsuccess = () => {
        const db = abrir.result;
        const lojas = Array.from(db.objectStoreNames);
        const dados: Record<string, { chaves?: IDBValidKey[]; valores?: unknown[] }> = {};
        if (!lojas.length) {
          db.close();
          resolve({ name, version, dados });
          return;
        }
        const tx = db.transaction(lojas, "readonly");
        tx.oncomplete = () => { db.close(); resolve({ name, version, dados }); };
        tx.onabort = () => { db.close(); reject(tx.error); };
        for (const loja of lojas) {
          dados[loja] = {};
          const store = tx.objectStore(loja);
          const chaves = store.getAllKeys();
          const valores = store.getAll();
          chaves.onsuccess = () => { dados[loja].chaves = chaves.result; };
          valores.onsuccess = () => { dados[loja].valores = valores.result; };
        }
      };
    })));
  });
}

test("relatório do Atual mostra o tipo efetivo em Oportunidades e no desenho", async ({ page }) => {
  const cliente = criarCliente("Cliente");
  const fluxo = criarFluxo("Conferência");
  const no = criarElemento("etapa", { x: 0, y: 0 }, fluxo.atual);
  Object.assign(no.data, { label: "Divergência?", tipoAtividade: "decisao", tempoMinutos: 30, frequenciaMensal: 100, custoHoraManual: 60 });
  fluxo.atual.nodes.push(no);
  cliente.fluxos.push(fluxo);
  await page.goto("/compartilhar");
  await page.evaluate(async (dados) => {
    await new Promise<void>((resolve, reject) => {
      const abrir = indexedDB.open("ops-blueprint-br", 1);
      abrir.onupgradeneeded = () => abrir.result.createObjectStore("workflow");
      abrir.onerror = () => reject(abrir.error);
      abrir.onsuccess = () => {
        const db = abrir.result;
        const tx = db.transaction("workflow", "readwrite");
        tx.objectStore("workflow").put(dados, "dados-v3");
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    });
  }, { versao: VERSAO_DADOS, clientes: [cliente] });

  await page.goto(`/relatorio?cliente=${cliente.id}&fluxo=${fluxo.id}`);
  const relatorio = page.locator("article.relatorio");
  await expect(relatorio.getByTestId("capa-cenario")).toHaveText("Atual");
  await expect(relatorio).not.toContainText(/Proposto/i);
  await expect(relatorio.getByTestId("decomposicao-economia")).toHaveCount(0);
  await expect(relatorio.getByTestId("comparativo-rolagem")).toHaveCount(0);
  await expect(relatorio.getByTestId("tabela-oportunidades").getByRole("cell", { name: "Divergência? · Regra / verificação · Modo: Manual", exact: true })).toBeVisible();
  await expect(relatorio.getByRole("img", { name: "Desenho do processo" }).getByText("Regra / verificação")).toBeVisible();
});

test("prévia permite inspecionar, navegar, ler sugestões e abrir o relatório sem gravar", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  await page.goto("/app");
  const salvo = page.getByRole("status").filter({ hasText: /^Salvo neste navegador$/ });
  await expect(salvo).toBeVisible();
  // Deixa uma atividade do fluxo salvo selecionada para exercitar o Delete com o modal aberto.
  const atividade = page.locator(".react-flow__node-etapa").first();
  await atividade.click();
  await expect(atividade).toHaveClass(/\bselected\b/);
  await expect(salvo).toBeVisible();
  await page.getByRole("button", { name: "Mostrar navegação" }).click();
  const antes = await lerIndexedDB(page);
  expect(antes.length).toBeGreaterThan(0);
  await page.evaluate(() => {
    const transacao = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (lojas, modo, opcoes) {
      if (modo === "readwrite" || modo === "versionchange") {
        document.documentElement.dataset.escritaNaPrevia = "sim";
      }
      return transacao.call(this, lojas, modo, opcoes);
    };
  });

  await page.getByRole("button", { name: "Modelos por área" }).click();
  await page.getByRole("button", { name: "Ver exemplo: as 5 frentes" }).click();
  const previa = page.getByRole("dialog", { name: "Armazém — Essenciais 80/20" });
  await expect(previa.getByText("Só visualização — nada é salvo")).toBeVisible();
  await previa.getByRole("combobox", { name: "Fluxo" }).selectOption({ label: "Expedição" });
  const canvas = previa.getByTestId("previa-fluxo");
  const card = canvas.locator(".react-flow__node-etapa").first();
  await card.click();
  const painel = previa.getByRole("region", { name: "Atividade em somente leitura" });
  await expect(painel.getByText("Somente leitura")).toBeVisible();
  await expect(painel.getByRole("heading")).toBeVisible();
  await expect(painel.locator("input, textarea, select, [contenteditable=true]")).toHaveCount(0);

  const transformacao = await canvas.locator(".react-flow__viewport").getAttribute("style");
  await canvas.getByRole("button", { name: "Ampliar" }).click();
  await expect(canvas.locator(".react-flow__viewport")).not.toHaveAttribute("style", transformacao!);
  const posicao = await card.getAttribute("style");
  const area = await canvas.locator(".react-flow__pane").boundingBox();
  if (!area) throw new Error("Área do desenho indisponível");
  const antesDeMover = await canvas.locator(".react-flow__viewport").getAttribute("style");
  await page.mouse.move(area.x + 10, area.y + 10);
  await page.mouse.down();
  await page.mouse.move(area.x + 100, area.y + 65, { steps: 5 });
  await page.mouse.up();
  await expect(canvas.locator(".react-flow__viewport")).not.toHaveAttribute("style", antesDeMover!);
  await expect(card).toHaveAttribute("style", posicao!);

  await previa.getByRole("button", { name: "Sugestões", exact: true }).click();
  await card.focus();
  await card.press("Enter");
  await expect(painel.getByRole("heading")).toBeVisible();
  await card.press("Delete");
  await expect(card).toBeAttached();
  await expect(canvas.getByTestId("proxima-atividade")).toHaveCount(0);

  await previa.getByRole("button", { name: "Sugestões", exact: true }).click();
  const sugestoes = previa.getByRole("region", { name: "Sugestões de automação" });
  await expect(sugestoes.getByRole("button", { name: "Criar cópia para aplicar" })).toBeVisible();
  const aplicar = sugestoes.getByRole("button", { name: /^Aplicar sugestão/ });
  await expect(aplicar.first()).toBeDisabled();
  for (const botao of await aplicar.all()) await expect(botao).toBeDisabled();

  await previa.getByRole("button", { name: "Abrir relatório do exemplo" }).click();
  const relatorio = previa.getByRole("region", { name: "Relatório do exemplo" });
  await expect(relatorio.locator("article")).toHaveAttribute("data-somente-leitura", "sim");
  await expect(relatorio.getByTestId("capa-cenario")).toHaveText("Atual × Proposto");
  await previa.getByRole("button", { name: "Voltar ao fluxo" }).click();
  await previa.getByRole("button", { name: "Sair do exemplo" }).click();
  await page.getByRole("button", { name: "Fechar modelos" }).click();

  expect(await lerIndexedDB(page)).toEqual(antes);
  await expect(page.locator("html")).not.toHaveAttribute("data-escrita-na-previa", "sim");
});
