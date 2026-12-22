import { expect, test, type Page } from "@playwright/test";

// v0.5.12 — Edição rápida: três quadrados Gente | Recursos | Sistemas que abrem o picker
// do eixo + 4º quadrado Modo (4 opções); R$/h só leitura (Gente); persistência e sincronia.
// v0.5.13 — a face do quadrado mostra só o nome do eixo ("Modo" no 4º); itens/modo por extenso só no picker.
// Capturas em .smoke/quadrado-rotulos/ (fora do git).

const DIR = ".smoke/quadrado-rotulos";
const foto = (page: Page, nome: string) => page.screenshot({ path: `${DIR}/${nome}.png` });
const etapa = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
});

test("edição rápida: quadrados Gente | Recursos | Sistemas | Modo abrem o picker, R$/h só leitura, persiste", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(300);

  const card = etapa(page, "conferir");
  await card.click();
  await page.getByTestId("abrir-edicao-rapida").click();
  const ed = page.getByTestId("edicao-rapida");
  await expect(ed).toBeVisible();
  const quadrado = (eixo: string) => ed.getByTestId(`quadrado-rapido-${eixo}`);
  const picker = (eixo: string) => ed.getByTestId(`picker-rapido-${eixo}`);

  // Protagonistas: 4 quadrados numa fileira. Sem fileira solta de modos, sem selects, sem campo de R$/h, sem picker aberto.
  for (const eixo of ["gente", "recursos", "sistemas", "modo"]) await expect(quadrado(eixo)).toBeVisible();
  const ys = await Promise.all(["gente", "recursos", "sistemas", "modo"].map(async (e) => Math.round((await quadrado(e).boundingBox())!.y)));
  expect(new Set(ys).size).toBe(1);
  await expect(quadrado("gente")).toHaveAttribute("data-n", "1");
  // v0.5.13: face = nome do eixo, nunca o 1º vínculo.
  for (const [e, nome] of [["gente", "Gente"], ["recursos", "Recursos"], ["sistemas", "Sistemas"], ["modo", "Modo"]])
    await expect(quadrado(e)).toContainText(nome);
  await expect(quadrado("gente")).not.toContainText("Analista");
  for (const m of ["Manual", "Híbrida", "Automática"]) await expect(quadrado("modo")).not.toContainText(m);
  await expect(quadrado("recursos")).toHaveAttribute("data-n", "0");
  await expect(quadrado("sistemas")).toHaveAttribute("data-n", "0");
  await expect(ed.getByRole("radio", { name: /Híbrida|Manual|Automática/ })).toHaveCount(0);
  const modoInicial = (await quadrado("modo").getAttribute("data-modo"))!;
  await expect(ed.getByRole("combobox")).toHaveCount(0);
  await expect(ed.getByLabel("Custo/hora (R$)")).toHaveCount(0);
  await expect(ed.locator('[data-testid^="picker-rapido-"]')).toHaveCount(0);
  const taxa = ed.getByTestId("taxa-edicao");
  await expect(taxa).toHaveText("R$ 80,00");
  await expect(taxa).toHaveAttribute("data-origem", "cargo");
  await foto(page, "1-edicao-rapida-quadrados");
  await ed.screenshot({ path: `${DIR}/1b-popover-fechado.png` });

  // Gente (v0.6.0): várias pessoas — o responsável define o R$/h; envolvidos não somam custo. O picker fica aberto.
  await quadrado("gente").click();
  await expect(quadrado("gente")).toHaveAttribute("aria-pressed", "true");
  await expect(picker("gente")).toBeVisible();
  await expect(picker("gente")).toContainText("Vários");
  const analista = picker("gente").getByRole("checkbox", { name: /Analista de faturamento/ });
  const gerente = picker("gente").getByRole("checkbox", { name: /Gerente administrativo/ });
  await expect(analista).toHaveAttribute("aria-checked", "true");
  await expect(analista).toContainText("Resp.");
  await ed.screenshot({ path: `${DIR}/2-picker-gente.png` });
  await gerente.click();
  await expect(picker("gente")).toBeVisible();
  await expect(gerente).toHaveAttribute("aria-checked", "true");
  await expect(quadrado("gente")).toHaveAttribute("data-n", "2");
  await expect(taxa).toHaveText("R$ 80,00");
  await expect(picker("gente").getByTestId("nota-envolvidos")).toContainText("1 envolvido");
  // ★ troca o responsável: o R$/h passa a ser o do gerente; o analista vira envolvido.
  await picker("gente").getByRole("button", { name: /Tornar .*Gerente administrativo responsável/ }).click();
  await expect(taxa).toHaveText("R$ 150,00");
  await expect(gerente).toContainText("Resp.");
  await expect(analista).toHaveAttribute("aria-checked", "true");
  // Desmarcar o responsável promove o envolvido; volta ao estado inicial (só o analista).
  await gerente.click();
  await expect(taxa).toHaveText("R$ 80,00");
  await expect(gerente).toHaveAttribute("aria-checked", "false");
  await expect(analista).toContainText("Resp.");
  await expect(quadrado("gente")).toHaveAttribute("data-n", "1");

  // Recursos: multi-vínculo; o picker fica aberto para marcar vários.
  await quadrado("recursos").click();
  await expect(picker("recursos")).toBeVisible();
  await picker("recursos").getByRole("checkbox", { name: /Impressora de guias/ }).click();
  await expect(picker("recursos").getByRole("checkbox", { name: /Impressora de guias/ })).toHaveAttribute("aria-checked", "true");
  await expect(quadrado("recursos")).toHaveAttribute("data-n", "1");
  await expect(quadrado("recursos")).toContainText("Recursos");
  await expect(quadrado("recursos")).not.toContainText("TESTE");
  await ed.screenshot({ path: `${DIR}/3-picker-recursos.png` });

  // Sistemas: clicar em outro quadrado troca o picker.
  await quadrado("sistemas").click();
  await expect(picker("recursos")).toHaveCount(0);
  await expect(quadrado("recursos")).toHaveAttribute("aria-pressed", "false");
  await picker("sistemas").getByRole("checkbox", { name: /ERP/ }).click();
  await picker("sistemas").getByRole("checkbox", { name: /Robô de conferência/ }).click();
  await expect(quadrado("sistemas")).toHaveAttribute("data-n", "2");
  await expect(quadrado("sistemas")).toContainText("Sistemas");
  await expect(quadrado("sistemas")).not.toContainText("TESTE");
  await expect(quadrado("sistemas")).not.toContainText("+1");
  await foto(page, "4-sistemas-vinculados");
  await ed.screenshot({ path: `${DIR}/4b-picker-sistemas.png` });
  // 2º clique no mesmo quadrado fecha.
  await quadrado("sistemas").click();
  await expect(picker("sistemas")).toHaveCount(0);

  // Modo: 4º quadrado, mesma lógica (escolha única, fecha ao escolher).
  await quadrado("modo").click();
  await expect(quadrado("modo")).toHaveAttribute("aria-pressed", "true");
  const pm = picker("modo");
  await expect(pm.getByRole("radio")).toHaveCount(4);
  for (const nome of ["Manual", "Híbrida", "Sistema", "Automática"]) await expect(pm.getByRole("radio", { name: new RegExp(nome) })).toBeVisible();
  await expect(pm.locator('[aria-checked="true"]')).toHaveCount(1);
  await ed.screenshot({ path: `${DIR}/4c-picker-modo.png` });
  const novoModo = modoInicial === "automatica" ? "Híbrida" : "Automática";
  await pm.getByRole("radio", { name: new RegExp(novoModo) }).click();
  await expect(pm).toHaveCount(0);
  const valorModo = novoModo === "Híbrida" ? "hibrida" : "automatica";
  await expect(quadrado("modo")).toHaveAttribute("data-modo", valorModo);
  await expect(quadrado("modo")).toContainText("Modo");
  await expect(quadrado("modo")).not.toContainText(novoModo);
  await expect(quadrado("modo")).toHaveAttribute("aria-label", new RegExp(`Modo: ${novoModo}`));
  await expect(card.locator("[data-modo]")).toHaveAttribute("data-modo", valorModo);
  await ed.screenshot({ path: `${DIR}/4d-popover-final.png` });

  // Popover continua compacto.
  expect((await ed.boundingBox())!.width).toBeLessThanOrEqual(320);

  // Enter fecha (num input), como antes.
  await ed.getByLabel("Tempo (min)").press("Enter");
  await expect(ed).toHaveCount(0);
  await page.waitForTimeout(800);

  // Persistência + sincronia com a Composição da caixa.
  await page.reload();
  await expect(card).toBeVisible();
  await card.click();
  await page.waitForTimeout(700);
  const bloco = page.getByTestId("composicao-caixa");
  await expect(bloco).toBeVisible();
  await expect(bloco.getByTestId("resumo-composicao")).toHaveAttribute("aria-label", "1 cargo · 1 recurso · 2 sistemas");
  await expect(bloco.getByTestId("recursos-etapa")).toContainText("Impressora de guias");
  await expect(bloco.getByTestId("sistemas-etapa")).toContainText("Robô de conferência");
  // Modo persistiu e continua no painel longo também.
  await expect(card.locator("[data-modo]")).toHaveAttribute("data-modo", valorModo);
  await bloco.getByTestId("avancado-atividade").locator("summary").click();
  const radiosPainel = page.getByRole("complementary", { name: "Painel lateral" }).getByRole("radiogroup", { name: "Modo de execução" });
  await expect(radiosPainel).toBeVisible();
  await expect(radiosPainel.getByRole("radio", { name: new RegExp(novoModo) })).toHaveAttribute("aria-checked", "true");
  await foto(page, "5-composicao-sincronizada");

  // Desvincular pelo picker reflete na composição; Esc fecha.
  await page.keyboard.press("Escape");
  await card.click();
  await page.getByTestId("abrir-edicao-rapida").click();
  await expect(ed).toBeVisible();
  await expect(quadrado("sistemas")).toHaveAttribute("data-n", "2");
  await quadrado("sistemas").click();
  await picker("sistemas").getByRole("checkbox", { name: /ERP/ }).click();
  await expect(quadrado("sistemas")).toHaveAttribute("data-n", "1");
  await page.keyboard.press("Escape");
  await expect(ed).toHaveCount(0);
  await card.click();
  await page.waitForTimeout(700);
  await expect(page.getByTestId("composicao-caixa").getByTestId("resumo-composicao")).toHaveAttribute(
    "aria-label",
    "1 cargo · 1 recurso · 1 sistema",
  );
  expect(erros).toEqual([]);
});

test("B3: \"+ Item\" abre o seletor do eixo (destaque + lista, Gerenciar no rodapé); 2º clique fecha", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await page.waitForTimeout(300);
  await etapa(page, "receber").click();
  await page.waitForTimeout(700);
  const bloco = page.getByTestId("composicao-caixa");
  await expect(bloco).toBeVisible();
  // Sem quadrados de contagem no topo (B3).
  await expect(bloco.locator('[data-testid^="chip-"]')).toHaveCount(0);
  const eixo = (id: string) => bloco.locator(`[data-eixo="${id}"]`);
  const abrir = { recursos: "+ Recurso", sistemas: "+ Sistema" } as const;
  for (const id of ["recursos", "sistemas"] as const) {
    await eixo(id).getByRole("button", { name: abrir[id] }).click();
    await expect(eixo(id)).toHaveAttribute("data-ativo", "sim");
    for (const outro of ["recursos", "sistemas"].filter((x) => x !== id)) await expect(eixo(outro)).toHaveAttribute("data-ativo", "nao");
    await expect(eixo(id).getByRole("group")).toBeVisible();
    await expect(eixo(id).getByRole("group").getByRole("button", { name: /^(Gerenciar|Cadastrar) .* →$/ })).toBeVisible();
    if (id === "recursos") await foto(page, "6-composicao-quadrado-recursos");
  }
  // 2º clique fecha.
  await eixo("sistemas").getByRole("button", { name: "Fechar lista" }).click();
  await expect(eixo("sistemas")).toHaveAttribute("data-ativo", "nao");
  await expect(eixo("sistemas").getByRole("group")).toHaveCount(0);
  // Envolvidos (Gente) em Avançado, mesmo padrão.
  await bloco.getByTestId("avancado-atividade").locator("summary").click();
  await eixo("gente-envolvidos").getByRole("button", { name: "+ Envolvido" }).click();
  await expect(eixo("gente-envolvidos")).toHaveAttribute("data-ativo", "sim");
  await bloco.screenshot({ path: `${DIR}/7-composicao-eixo-gente.png` });
  expect(erros).toEqual([]);
});
