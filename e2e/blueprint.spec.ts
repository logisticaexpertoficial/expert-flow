import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { DadosApp } from "../src/lib/tipos";
import { gerarPng } from "./png";

// Mantém o roteiro do canvas independente da altura do banner inicial.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  // F1: navegação e painel vêm recolhidos; este roteiro usa os dois abertos (preferência salva).
  await page.addInitScript(() => localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: true })));
});

// Roteiro de consultoria de ponta a ponta, no navegador, começando sem dados salvos.

function vigiarConsole(page: Page): string[] {
  const erros: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error")
      erros.push(`[console.error] ${m.text()} (${m.location().url})`);
  });
  page.on("pageerror", (e) => erros.push(`[exceção] ${e.message}`));
  return erros;
}

/** Preenche e confirma o modal acessível da aplicação. */
async function responderDialogo(page: Page, texto: string) {
  const modal = page.getByRole("dialog");
  await expect(modal.getByRole("textbox", { name: "Nome" })).toBeFocused();
  await modal.getByRole("textbox", { name: "Nome" }).fill(texto);
  await modal.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(modal).not.toBeVisible();
}

/** Captura de tela para conferência visual (fica em .smoke/, fora do git). */
async function foto(page: Page, nome: string) {
  await page.screenshot({ path: `.smoke/telas/${nome}.png`, fullPage: true });
}

async function fotoUX(page: Page, nome: string) {
  await page.screenshot({ path: `.smoke/telas-ux/${nome}.png`, fullPage: true });
}

async function lerIndexedDB(page: Page, chave: string) {
  return page.evaluate(
    (k) =>
      new Promise<unknown>((res, rej) => {
        const r = indexedDB.open("ops-blueprint-br", 1);
        r.onsuccess = () => {
          const q = r.result
            .transaction("workflow")
            .objectStore("workflow")
            .get(k);
          q.onsuccess = () => {
            res(q.result);
            r.result.close();
          };
          q.onerror = () => rej(q.error);
        };
        r.onerror = () => rej(r.error);
      }),
    chave,
  );
}

test("dados da v0.2 no navegador migram para a v0.3 sem tocar no registro antigo", async ({
  page,
}) => {
  const erros = vigiarConsole(page);
  const v02 = JSON.parse(
    readFileSync("tests/fixtures/backup-v02.json", "utf8"),
  );
  const gravado = { versao: 2, clientes: v02.clientes };
  // Prepara o legado no mesmo origin, sem montar a aplicação nem disparar
  // pagehide/salvamento pendente do exemplo sobre a fixture que será migrada.
  const raiz = (url: URL) => url.pathname === "/";
  await page.route(raiz, (rota) => rota.fulfill({ contentType: "text/html", body: '<link rel="icon" href="/icon.png">' }));
  await page.goto("/");
  await page.unroute(raiz);
  // Simula um navegador que só tem dados da v0.2.
  await page.evaluate(
    (valor) =>
      new Promise<void>((res, rej) => {
        const r = indexedDB.open("ops-blueprint-br", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("workflow");
        r.onsuccess = () => {
          const t = r.result.transaction("workflow", "readwrite");
          t.objectStore("workflow").clear();
          t.objectStore("workflow").put(valor, "dados-v2");
          t.oncomplete = () => {
            r.result.close();
            res();
          };
          t.onerror = () => rej(t.error);
        };
      }),
    gravado,
  );
  await page.goto("/");
  await expect(
    page.getByText("Seus dados foram atualizados para a v0.3"),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Clínica v0.2", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sistemas", exact: true }).click();
  await expect(page.getByLabel("Nome do sistema").first()).toHaveValue(
    "ERP",
  );
  await expect
    .poll(
      async () =>
        (
          (await lerIndexedDB(page, "dados-v3")) as
            { versao?: number } | undefined
        )?.versao,
    )
    .toBe(3);
  expect(await lerIndexedDB(page, "dados-v2")).toEqual(gravado);
  expect(erros).toEqual([]);
});

test("consultoria completa: cliente, cargo, sistema com logo, fluxo, proposto e relatório", async ({
  page,
}) => {
  const erros = vigiarConsole(page);
  await page.goto("/");
  await expect(page.getByText("Clínica Exemplo").first()).toBeVisible();
  // Exemplo: cards mostram o modo (cor + ícone) e a legenda abre sob demanda no canvas (F1).
  await page.getByRole("button", { name: "Legenda", exact: true }).click();
  await expect(
    page.locator('.react-flow__node[data-id="lancar"] [data-modo="hibrida"]'),
  ).toBeVisible();
  await expect(
    page.locator('.react-flow__node[data-id="receber"] [data-modo="manual"]'),
  ).toBeVisible();
  await expect(
    page.getByText("Automática", { exact: true }).first(),
  ).toBeVisible();
  await foto(page, "2-exemplo-modos");

  // Modal: nome vazio, foco contido, Esc e clique fora cancelam sem criar.
  // Clientes ficam no seletor (sem tela própria); o menu continua aberto durante o diálogo.
  await page.getByRole("button", { name: /trocar ou gerenciar clientes/ }).click();
  const novoCliente = page.getByTitle("Novo cliente");
  await novoCliente.click();
  const modal = page.getByRole("dialog");
  await expect(modal.getByRole("button", { name: "Confirmar", exact: true })).toBeDisabled();
  await page.keyboard.press("Shift+Tab");
  await expect(modal.getByRole("button", { name: "Cancelar" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(modal.getByRole("textbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(novoCliente).toBeFocused();
  await novoCliente.click();
  await page.mouse.click(5, 5);
  await expect(modal).not.toBeVisible();

  // Cliente
  await page.getByTitle("Novo cliente").click();
  await responderDialogo(page, "Cliente E2E");
  await expect(
    page.getByRole("heading", { name: "Cliente E2E", exact: true }),
  ).toBeVisible();

  // Renomear preserva o nome inicial e permite confirmar com Enter.
  await page.getByRole("button", { name: /trocar ou gerenciar clientes/ }).click();
  await page.locator("aside").getByTitle("Renomear", { exact: true }).last().click();
  await expect(modal.getByRole("textbox")).toHaveValue("Cliente E2E");
  await modal.getByRole("textbox").fill("Cliente E2E");
  await page.keyboard.press("Enter");
  await expect(modal).not.toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("menu-clientes")).toHaveCount(0);

  // Cargo
  await page.getByRole("button", { name: "Gente", exact: true }).click();
  await page.getByRole("button", { name: "Adicionar cargo", exact: true }).click();
  await page.getByLabel("Nome", { exact: true }).fill("Analista");
  await page.getByText("Calcular a partir do salário", { exact: true }).click();
  await page.getByLabel("Salário mensal (R$)").fill("13.200,00");
  await page.getByLabel("Encargos/benefícios (%)").fill("50");
  await page.getByLabel("Horas/mês").fill("0");
  await expect(page.getByRole("button", { name: "Aplicar", exact: true })).toBeDisabled();
  await page.getByLabel("Horas/mês").fill("220");
  await page.getByRole("button", { name: "Aplicar", exact: true }).click();
  await expect(page.getByLabel("Custo/hora (R$)")).toHaveValue("90");
  await fotoUX(page, "1-times-calculadora");
  // Confirmação destrutiva: Esc preserva, Enter no botão confirma.
  await page.getByRole("button", { name: "Adicionar cargo", exact: true }).click();
  const excluirCargo = page.getByRole("button", { name: "Excluir cargo Cargo 2", exact: true });
  await excluirCargo.click();
  await page.keyboard.press("Escape");
  await expect(excluirCargo).toBeVisible();
  await excluirCargo.click();
  await expect(modal.getByRole("button", { name: "Excluir", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(excluirCargo).not.toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Salvo neste navegador");

  await page.getByText("Calcular a partir do salário", { exact: true }).click();

  // Sistema com logo (PNG 400×200 → reduzido para 128×64)
  await page.getByRole("button", { name: "Sistemas", exact: true }).click();
  await page.getByRole("button", { name: "Adicionar sistema" }).click();
  await page.getByLabel("Nome do sistema").fill("ERP Nuvem");
  await page.getByLabel("Custo mensal").fill("500");
  await page.getByLabel("Custo por uso").fill("0,25");
  await page.getByLabel("Logo de ERP Nuvem", { exact: true }).setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: gerarPng(400, 200),
  });
  const logo = page.locator('img[alt="ERP Nuvem"]');
  await expect(logo).toBeVisible();
  expect(
    await logo.evaluate((i: HTMLImageElement) => [
      i.naturalWidth,
      i.naturalHeight,
    ]),
  ).toEqual([128, 64]);
  await page.getByText("Mensal: conta 1× por fluxo.", { exact: false }).click();
  await expect(
    page.getByText("conta uma vez por fluxo", { exact: false }),
  ).toBeVisible();

  // Gravado no IndexedDB no formato v3
  await expect
    .poll(async () => {
      const d = (await lerIndexedDB(page, "dados-v3")) as
        | {
            versao: number;
            clientes: {
              nome: string;
              sistemas: { logo: string | null; custoPorUso: number | null }[];
            }[];
          }
        | undefined;
      const c = d?.clientes.find((x) => x.nome === "Cliente E2E");
      return [
        d?.versao,
        c?.sistemas[0]?.custoPorUso,
        c?.sistemas[0]?.logo?.startsWith("data:image/"),
      ];
    })
    .toEqual([3, 0.25, true]);

  console.log("Cadastro de cliente, cargo e sistema concluído");
  // Fluxo filho e pai criados pela interface, com formas arrastadas para posições reais.
  // Cadastros abrem num painel sobre o canvas; Esc volta ao fluxo.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("painel-cadastro")).toHaveCount(0);
  await page.getByTitle("Novo fluxo").click();
  await responderDialogo(page, "Subprocesso E2E");
  await page
    .getByRole("navigation", { name: "Elementos do fluxograma" })
    .getByRole("button", { name: "Atividade", exact: true })
    .click();
  await page.getByLabel("Nome do elemento").fill("Conferir documento");
  await page.getByTitle("Novo fluxo").click();
  await responderDialogo(page, "Processo E2E");
  const canvas = page.locator(".react-flow");
  // Converte coordenadas do desenho pela transformação visível do DOM, sem acessar o store.
  async function pontoDoDesenho(x: number, y: number) {
    const box = (await canvas.boundingBox())!;
    const ponto = await page.locator(".react-flow__viewport").evaluate(
      (el, p) => {
        const m = new DOMMatrix(getComputedStyle(el).transform);
        return { x: m.a * p.x + m.e, y: m.d * p.y + m.f };
      },
      { x, y },
    );
    return { x: box.x + ponto.x, y: box.y + ponto.y };
  }
  async function soltar(tipo: string, x: number, y: number) {
    const ponto = await pontoDoDesenho(x, y);
    const dt = await page.evaluateHandle(() => new DataTransfer());
    const nomes: Record<string, string> = {
      raia: "Desenhar fase",
      etapa: "Atividade",
      inicio: "Início",
      fim: "Fim",
      decisao: "Decisão",
      subprocesso: "Subprocesso",
    };
    await page
      .getByRole("navigation", { name: "Elementos do fluxograma" })
      .getByRole("button", { name: nomes[tipo], exact: true })
      .dispatchEvent("dragstart", { dataTransfer: dt });
    await canvas.dispatchEvent("drop", {
      dataTransfer: dt,
      clientX: ponto.x,
      clientY: ponto.y,
    });
  }
  async function renomear(nome: string) {
    await page.getByLabel("Nome do elemento").fill(nome);
  }
  // A1: Tipo/Vínculo da fase ficam em "Avançado" no painel da fase.
  async function abrirAvancadoDaFase() {
    const av = page.getByTestId("avancado-fase");
    if ((await av.getAttribute("open")) === null) await av.locator("summary").click();
  }
  await soltar("raia", 30, 35);
  await renomear("Atendimento");
  await abrirAvancadoDaFase();
  await page.getByLabel("Tipo da fase").selectOption("cargo");
  await page
    .getByLabel("Vínculo da fase")
    .selectOption({ label: "Analista" });
  const raiaCargo = page.locator(".react-flow__node-raia").first();
  await expect(raiaCargo).toBeVisible();
  // Redimensionamento pela alça do React Flow.
  await raiaCargo.getByText("Atendimento", { exact: true }).click();
  const alca = raiaCargo.locator(
    ".react-flow__resize-control.bottom.right.handle",
  );
  const bAlca = (await alca.boundingBox())!;
  await page.mouse.move(bAlca.x + bAlca.width / 2, bAlca.y + bAlca.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    bAlca.x + bAlca.width / 2 + 50,
    bAlca.y + bAlca.height / 2 + 45,
    { steps: 5 },
  );
  await page.mouse.up();
  await soltar("raia", 30, 340);
  await renomear("Sistemas");
  await abrirAvancadoDaFase();
  await page.getByLabel("Tipo da fase").selectOption("sistema");
  await page
    .getByLabel("Vínculo da fase")
    .selectOption({ label: "ERP Nuvem" });
  console.log("Fases criadas e redimensionadas");
  await soltar("inicio", 70, 110);
  await renomear("Início");
  const inicioNovo = (await page.locator(".react-flow__node-inicio.selected").getAttribute("data-testid"))!;
  await soltar("etapa", 170, 100);
  await renomear("Receber pedido");
  const cargo = page.getByLabel("Cargo", { exact: true });
  await expect(cargo).toHaveValue(/cargo-/);
  const sistemasEtapa = page.getByTestId("sistemas-etapa");
  await sistemasEtapa.getByRole("button", { name: "+ Sistema" }).click();
  await sistemasEtapa.getByRole("checkbox", { name: /ERP Nuvem/ }).check();
  await soltar("decisao", 430, 90);
  await renomear("Aprovado?");
  await soltar("etapa", 570, 100);
  await renomear("Aprovar");
  await soltar("etapa", 440, 400);
  await renomear("Revisar");
  await expect(page.getByTestId("sistemas-etapa").getByRole("button", { name: "Remover vínculo ERP Nuvem" })).toHaveCount(1);
  // Mover entre raias atualiza o vínculo de sistema e o pertencimento.
  const revisar = page
    .locator(".react-flow__node-etapa")
    .filter({ hasText: "Revisar" });
  async function moverRevisar(x: number, y: number) {
    const b = (await revisar.boundingBox())!,
      destino = await pontoDoDesenho(x, y);
    await page.mouse.move(b.x + 30, b.y + 15);
    await page.mouse.down();
    await page.mouse.move(destino.x + 30, destino.y + 15, { steps: 10 });
    await page.mouse.up();
  }
  await moverRevisar(550, 170);
  await revisar.click();
  await expect(page.getByTestId("sistemas-etapa").getByRole("button", { name: "Remover vínculo ERP Nuvem" })).toHaveCount(0);
  await moverRevisar(440, 400);
  await revisar.click();
  await expect(page.getByTestId("sistemas-etapa").getByRole("button", { name: "Remover vínculo ERP Nuvem" })).toHaveCount(1);
  await page.getByLabel("Cargo", { exact: true }).selectOption({ index: 1 });
  await page.getByTestId("avancado-atividade").locator("summary").click();
  await page.getByRole("radio", { name: /Híbrida/ }).click();
  await soltar("fim", 730, 250);
  await renomear("Fim");
  const fimNovo = (await page.locator(".react-flow__node-fim.selected").getAttribute("data-testid"))!;
  async function ligar(origem: string, destino: string, baixo = false) {
    const no = (nome: string) => {
      if (nome === "Início") return page.getByTestId(inicioNovo);
      if (nome === "Fim") return page.getByTestId(fimNovo);
      return page.locator(".react-flow__node").filter({ has: page.getByText(nome, { exact: true }) });
    };
    const a = no(origem)
      .locator(
        baixo
          ? '.react-flow__handle.source[data-handleid="baixo"]'
          : ".react-flow__handle.source",
      )
      .first();
    const b = no(destino).locator(".react-flow__handle.target").first();
    const ba = (await a.boundingBox())!,
      bb = (await b.boundingBox())!;
    await page.mouse.move(ba.x + ba.width / 2, ba.y + ba.height / 2);
    await page.mouse.down();
    await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2, {
      steps: 12,
    });
    await page.mouse.up();
  }
  console.log("Elementos criados");
  await ligar("Início", "Receber pedido");
  const receberId = await page.locator(".react-flow__node-etapa").filter({ hasText: "Receber pedido" }).getAttribute("data-id");
  const decisaoId = await page.locator(".react-flow__node-decisao").filter({ hasText: "Aprovado?" }).getAttribute("data-id");
  await expect(page.getByRole("button", { name: `Edge from ${receberId} to ${decisaoId}`, exact: true })).toBeVisible();
  await ligar("Aprovado?", "Aprovar");
  await ligar("Aprovado?", "Revisar", true);
  await ligar("Aprovar", "Fim");
  await ligar("Revisar", "Fim");
  // A decisão entra na sequência e já recebe a ligação de entrada.
  await expect(page.locator(".react-flow__edge")).toHaveCount(10);
  await expect(
    page.locator(".react-flow__edge-text").filter({ hasText: "SIM" }),
  ).toBeVisible();
  await expect(
    page.locator(".react-flow__edge-text").filter({ hasText: "NÃO" }),
  ).toBeVisible();
  const revisado = page.getByRole("button", {
    name: `Edge from ${await revisar.getAttribute("data-id")} to ${await page.getByTestId(fimNovo).getAttribute("data-id")}`,
    exact: true,
  });
  await revisado.dispatchEvent("click");
  await page.getByLabel("Rótulo do conector").fill("Revisado");
  await page.getByLabel("Retorno (retrabalho)").check();
  await expect(
    revisado.locator(".react-flow__edge-path"),
  ).toHaveAttribute("style", /stroke-dasharray/);
  await soltar("subprocesso", 60, 420);
  await renomear("Subprocesso");
  await page
    .getByLabel("Fluxo do subprocesso")
    .selectOption({ label: "Subprocesso E2E" });
  await page
    .getByRole("button", { name: "Abrir subprocesso", exact: true })
    .click();
  await expect(
    page.locator(".react-flow__node").getByText("Conferir documento", { exact: true }),
  ).toBeVisible();
  await page
    .locator("main > header").getByRole("button", { name: "Processo E2E", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Criar proposto", exact: true })
    .click();
  await page.getByTestId("criar-proposto-confirmar").click(); // UX-30: confirma no diálogo
  await expect(
    page.getByRole("button", { name: "Atual × Proposto", exact: true }),
  ).toBeVisible();
  await page
    .locator(".react-flow__node-etapa")
    .filter({ hasText: "Revisar" })
    .click();
  await page.getByTestId("avancado-atividade").locator("summary").click();
  await page.getByRole("textbox", { name: "Tempo (min)", exact: true }).fill("30");
  await page.getByRole("radio", { name: /Automática/ }).click();
  await page
    .getByRole("button", {
      name: "Zerar tempo de pessoa (custo só dos sistemas)",
    })
    .click();
  await page.getByRole("button", { name: "← Painel do fluxo" }).click();
  await page
    .getByRole("button", { name: "Enquadrar fluxo", exact: true })
    .click();
  await page.locator(".react-flow__pane").click({ position: { x: 160, y: 30 } });
  await expect(page.getByRole("heading", { name: "Painel do fluxo", exact: true })).toBeVisible();
  await foto(page, "6-fluxograma-completo");
  await fotoUX(page, "4-canvas-cards-logos-cenarios");
  await page.getByText("Pessoas, sistemas e indicadores", { exact: true }).click();
  await fotoUX(page, "5-painel-fluxo");
  await expect
    .poll(async () => {
      const d = (await lerIndexedDB(page, "dados-v3")) as {
        clientes: {
          nome: string;
          fluxos: {
            nome: string;
            atual: { nodes: { type: string }[]; edges: unknown[] };
            proposto: unknown;
          }[];
        }[];
      };
      const f = d?.clientes
        .find((c) => c.nome === "Cliente E2E")
        ?.fluxos.find((f) => f.nome === "Processo E2E");
      return [f?.atual.nodes.length, f?.atual.edges.length, !!f?.proposto];
    })
    .toEqual([12, 10, true]);
  const dados = (await lerIndexedDB(page, "dados-v3")) as DadosApp;
  const processo = dados.clientes
    .find((c) => c.nome === "Cliente E2E")!
    .fluxos.find((f) => f.nome === "Processo E2E")!;
  const atividade = processo.atual.nodes.find(
    (n) => n.data.label === "Receber pedido",
  )!;
  const raia = processo.atual.nodes.find(
    (n) => n.data.label === "Atendimento",
  )!;
  expect(atividade.raiaId).toBe(raia.id);
  expect(Number((raia.style as { height: number }).height)).toBeGreaterThan(
    200,
  );
  expect(
    processo.atual.nodes.find((n) => n.data.label === "Revisar")!
      .raiaId,
  ).toBe(
    processo.atual.nodes.find((n) => n.data.label === "Sistemas")!.id,
  );
  // Cadastros com uso real nos dois cenários, após vincular as atividades.
  await page.getByRole("button", { name: "Gente", exact: true }).click();
  await expect(page.getByText(/^Usado em [1-9][\d.]* atividades?$/)).toBeVisible();
  await expect(page.getByText("1 cargo · 1 sistema · 2 fluxos", { exact: true })).toBeVisible();
  await fotoUX(page, "2-times-cargos");
  await page.getByRole("button", { name: "Sistemas", exact: true }).click();
  await expect(page.getByText(/^Usado em [1-9][\d.]* atividades?$/)).toBeVisible();
  await page.getByText("Mensal: conta 1× por fluxo.", { exact: false }).click();
  await expect(page.getByTestId("painel-cadastro").getByText("conta uma vez por fluxo", { exact: false })).toBeVisible();
  await foto(page, "1-sistemas");
  await fotoUX(page, "3-sistemas-logos");
  await page.getByRole("button", { name: "Fechar cadastro" }).click();
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  await expect(
    page.getByRole("heading", { name: "Processo E2E", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Oportunidades de automação" }).first(),
  ).toBeVisible();
  await expect(page.locator('svg[aria-label="Desenho do processo"] [data-forma="raia"]')).toHaveCount(4);
  await expect(page.locator('svg[aria-label="Desenho do processo"] [data-forma="decisao"]')).toHaveCount(2);
  await expect(page.locator("svg image").first()).toBeVisible();
  await foto(page, "6-relatorio-completo");
  await fotoUX(page, "6-relatorio");
  await page.emulateMedia({ media: "print" });
  await page.pdf({
    path: ".smoke/relatorio-v03.pdf",
    format: "A4",
    printBackground: true,
  });

  expect(erros).toEqual([]);
});
