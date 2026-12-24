import { expect, test, type Locator } from "@playwright/test";
import { criarClienteModeloArmazemReferencia } from "../src/lib/modeloArmazemReferencia";

const modelo = criarClienteModeloArmazemReferencia();
const recebimento = modelo.fluxos[0];
const ciclo = modelo.fluxos[8];

async function conferirCards(canvas: Locator, fluxo: typeof recebimento, tipo: "etapa" | "subprocesso") {
  const cards = canvas.locator(`.react-flow__node-${tipo}`);
  const nos = fluxo.atual.nodes.filter((no) => (no.type ?? "etapa") === tipo);
  expect(nos.length).toBeGreaterThan(0);
  await expect(cards).toHaveCount(nos.length);
  let valores = 0;
  const fontes = new Set<number>();
  for (const no of nos) {
    const card = cards.and(canvas.locator(`[data-id="${no.id}"]`));
    const titulo = card.getByTestId(tipo === "etapa" ? "titulo-distante" : "titulo-subprocesso");
    await expect(card.locator("[data-lod]")).toHaveAttribute("data-lod", "distante");
    await expect(titulo).toHaveAttribute("title", no.data.label);
    const medicao = await titulo.evaluate((el) => {
      const estilo = getComputedStyle(el);
      const range = document.createRange();
      const palavras = Array.from(el.children, (palavra) => {
        range.selectNodeContents(palavra);
        return [...range.getClientRects()].map((ret) => ret.top);
      });
      return {
        texto: el.textContent ?? "",
        palavras,
        fonte: parseFloat(estilo.fontSize),
        hifens: estilo.hyphens,
        quebra: estilo.wordBreak,
        wrap: estilo.overflowWrap,
        cabe: el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight + 1,
      };
    });
    expect(medicao).toMatchObject({ hifens: "none", quebra: "normal", wrap: "normal", cabe: true });
    const prefixo = medicao.texto.replace(/…$/, "").trimEnd();
    const palavras = prefixo ? prefixo.split(" ") : [];
    expect(palavras).toEqual(no.data.label.split(/\s+/).slice(0, palavras.length));
    if (prefixo !== no.data.label) expect(medicao.texto).toMatch(/…$/);
    expect(medicao.palavras.every((retangulos) => retangulos.length === 1)).toBe(true);
    expect(new Set(medicao.palavras.flat()).size).toBeLessThanOrEqual(3);
    if (/^(Armazenagem|Endereçamento|Descarregar carga)$/.test(no.data.label)) {
      expect(medicao.texto).toBe(no.data.label);
    }
    const valor = card.getByTestId(tipo === "etapa" ? "valor-distante" : "rollup-subprocesso");
    if (await valor.count() && (await valor.innerText()).includes("R$")) {
      const tamanho = await valor.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(tamanho).toBeLessThanOrEqual(medicao.fonte);
      valores++;
    }
    fontes.add(medicao.fonte);
  }
  expect(valores).toBeGreaterThan(0);
  expect(fontes.size).toBe(1);
  return [...fontes][0];
}

async function reduzirAoMinimo(canvas: Locator) {
  const escala = () => canvas.locator(".react-flow__viewport").evaluate((el) =>
    new DOMMatrixReadOnly(getComputedStyle(el).transform).a);
  const area = (await canvas.boundingBox())!;
  const mouse = canvas.page().mouse;
  await mouse.move(area.x + area.width / 2, area.y + area.height / 2);
  // A roda leva o canvas direto ao limite, sem depender dos passos animados dos botões.
  await mouse.wheel(0, 2400);
  await expect.poll(escala).toBe(0.25);
}

test("títulos do armazém mantêm palavras inteiras e a mesma fonte no editor e na prévia", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false }));
  });
  await page.goto("/");
  const modelos = page.getByRole("button", { name: "Modelos por área" });
  await modelos.click();
  await page.getByRole("button", { name: `Ver exemplo: ${modelo.nome}` }).click();
  const previa = page.getByTestId("previa-fluxo");
  const canvasPrevia = previa.locator(".react-flow");
  const fluxoPrevia = page.getByRole("combobox", { name: "Fluxo", exact: true });
  await fluxoPrevia.selectOption({ label: recebimento.nome });
  await reduzirAoMinimo(canvasPrevia);
  const fonteAtividade = await conferirCards(canvasPrevia, recebimento, "etapa");
  await fluxoPrevia.selectOption({ label: ciclo.nome });
  await reduzirAoMinimo(canvasPrevia);
  const fonteSubprocesso = await conferirCards(canvasPrevia, ciclo, "subprocesso");
  await page.getByRole("button", { name: "Criar cópia", exact: true }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar" }).click();

  const canvas = page.locator(".react-flow");
  const enquadrar = page.getByRole("button", { name: "Enquadrar fluxo" });
  await page.getByRole("button", { name: recebimento.nome, exact: true }).click();
  await enquadrar.click();
  await reduzirAoMinimo(canvas);
  expect(await conferirCards(canvas, recebimento, "etapa")).toBe(fonteAtividade);
  await page.getByRole("button", { name: ciclo.nome, exact: true }).click();
  await enquadrar.click();
  await reduzirAoMinimo(canvas);
  expect(await conferirCards(canvas, ciclo, "subprocesso")).toBe(fonteSubprocesso);

  await modelos.click();
  await page.getByRole("button", { name: "Criar em novo cliente: CD Exemplo — Recebimento e armazenagem" }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar" }).click();
  await page.getByRole("button", { name: "Recebimento e armazenagem", exact: true }).click();
  await enquadrar.click();
  const fase = canvas.getByTestId("nome-raia").and(canvas.locator('[title="Armazenagem (putaway)"]'));
  await expect(fase.locator("xpath=ancestor::*[@data-lod][1]")).toHaveAttribute("data-lod", "distante");
  await expect(fase).toContainText(/\bArmazenagem\b/);
  const medidaFase = await fase.evaluate((el) => {
    const viewport = el.closest(".react-flow__viewport")!;
    const escala = new DOMMatrixReadOnly(getComputedStyle(viewport).transform).a;
    const range = document.createRange();
    range.selectNodeContents(el.firstElementChild!);
    const palavra = range.getBoundingClientRect();
    const titulo = el.getBoundingClientRect();
    return {
      fonte: parseFloat(getComputedStyle(el).fontSize) * escala,
      inteira: range.getClientRects().length === 1 && palavra.right <= titulo.right + 0.5,
    };
  });
  expect(medidaFase).toMatchObject({ inteira: true });
  expect(medidaFase.fonte).toBeGreaterThanOrEqual(11);
});

test("Enquadrar fluxo preserva os títulos inteiros na cópia do armazém", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false }));
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Modelos por área" }).click();
  await page.getByRole("button", { name: `Ver exemplo: ${modelo.nome}` }).click();
  await page.getByRole("combobox", { name: "Fluxo", exact: true }).selectOption({ label: recebimento.nome });
  await page.getByRole("button", { name: "Criar cópia", exact: true }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar" }).click();

  const canvas = page.locator(".react-flow");
  const enquadrar = page.getByRole("button", { name: "Enquadrar fluxo" });
  await enquadrar.click();
  const fase = canvas.locator('[data-id="raia-1"]').getByTestId("nome-raia");
  const enderecamento = canvas.locator('[data-id="r4"]');
  // Reproduz os nomes do reteste sem alterar os dados distribuídos com o modelo.
  await fase.dblclick();
  const nomeFase = page.getByRole("textbox", { name: "Nome da fase no canvas" });
  await nomeFase.fill("Armazenagem");
  await nomeFase.press("Enter");
  await enderecamento.getByTestId("titulo-distante").dblclick();
  const nomeAtividade = page.getByRole("textbox", { name: "Nome da atividade no card" });
  await nomeAtividade.fill("Endereçamento");
  await nomeAtividade.press("Enter");
  await enquadrar.click();

  const titulos = canvas.getByTestId("titulo-distante");
  for (const [titulo, nome] of [
    [fase, "Armazenagem"],
    [enderecamento.getByTestId("titulo-distante"), "Endereçamento"],
    [canvas.locator('[data-id="r3"]').getByTestId("titulo-distante"), "Descarregar carga"],
  ] as const) {
    await expect(titulo).toBeVisible();
    await expect(titulo).toHaveText(nome);
    const medida = await titulo.evaluate((el) => {
      const range = document.createRange();
      const limites = el.getBoundingClientRect();
      const zoom = new DOMMatrixReadOnly(getComputedStyle(el.closest(".react-flow__viewport")!).transform).a;
      const inteiras = [...el.children].every((palavra) => {
        range.selectNodeContents(palavra);
        const retangulos = range.getClientRects();
        return retangulos.length === 1 && retangulos[0].right <= limites.right + 0.5;
      });
      return { inteiras, zoom, fonte: parseFloat(getComputedStyle(el).fontSize), hifens: getComputedStyle(el).hyphens };
    });
    expect(medida).toMatchObject({ inteiras: true, hifens: "none" });
    expect(medida.zoom).toBeGreaterThanOrEqual(0.5);
    expect(medida.zoom).toBeLessThanOrEqual(0.8);
    expect(medida.fonte * medida.zoom).toBeGreaterThanOrEqual(9);
  }
  expect(await titulos.count()).toBeGreaterThan(1);
  expect(new Set(await titulos.evaluateAll((els) => els.map((el) => getComputedStyle(el).fontSize))).size).toBe(1);
});
