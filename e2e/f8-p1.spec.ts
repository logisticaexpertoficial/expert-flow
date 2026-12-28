import { expect, test } from "@playwright/test";

// Fase 8 — P1 da auditoria UX/UI, lote 1 (UX-07, UX-08, UX-09).
test.use({ viewport: { width: 1366, height: 768 } });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("opsbp:dica-nav:v1", "1"); } catch {} });
  await page.goto("/app");
  await expect(page.locator(".react-flow")).toBeVisible();
});

test("UX-07: selecionar uma atividade não é alteração (sem aviso de backup, nada a desfazer)", async ({ page }) => {
  await expect(page.getByTestId("aviso-backup")).toHaveCount(0);
  await page.locator(".react-flow__node-etapa").first().click();
  await page.locator(".react-flow__pane").click({ position: { x: 600, y: 420 } });
  await page.waitForTimeout(500);
  await expect(page.getByTestId("aviso-backup")).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(page.getByText(/Nada para desfazer/i)).toBeVisible();
});

test("UX-07: editar de verdade continua avisando e continua desfazendo", async ({ page }) => {
  await page.getByRole("button", { name: "Atividade", exact: true }).click();
  await expect(page.getByTestId("aviso-backup")).toBeVisible();
  // Encaixar a atividade pode mover outros cards para dentro ou fora da área renderizada.
  const selecionada = page.locator(".react-flow__node-etapa.selected");
  await expect(selecionada).toBeInViewport();
  const nova = page.getByTestId((await selecionada.getAttribute("data-testid"))!);
  await page.keyboard.press("Control+z");
  await expect(nova).toHaveCount(0);
  await page.keyboard.press("Control+Shift+z");
  await page.getByRole("button", { name: "Enquadrar fluxo" }).click();
  await expect(nova).toBeInViewport();
});

test("UX-07: arrastar uma atividade continua sendo uma edição desfazível", async ({ page }) => {
  const n = page.locator(".react-flow__node-etapa").first();
  const b = (await n.boundingBox())!;
  await page.mouse.move(b.x + 40, b.y + 20); await page.mouse.down();
  await page.mouse.move(b.x + 40, b.y + 140, { steps: 8 }); await page.mouse.up();
  await expect(page.getByTestId("aviso-backup")).toBeVisible();
  const b2 = (await n.boundingBox())!;
  expect(Math.abs(b2.y - b.y)).toBeGreaterThan(60);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => Math.abs((await n.boundingBox())!.y - b.y)).toBeLessThan(4);
});

test("UX-08: o estado do Proposto só aparece com o Proposto aberto e mostra o texto inteiro", async ({ page }) => {
  const estado = page.getByLabel("Estado do Proposto");
  await expect(estado).toHaveCount(0);
  await page.getByRole("button", { name: "Proposto", exact: true }).click();
  await expect(estado).toBeVisible();
  const { w, sw } = await estado.evaluate((e) => ({ w: e.getBoundingClientRect().width, sw: e.scrollWidth }));
  expect(w).toBeGreaterThanOrEqual(90); // agora na barra de status (fonte 11 px); o que importa é o texto caber inteiro
  expect(sw).toBeLessThanOrEqual(Math.ceil(w) + 1);
});

test("UX-09: o selo do cargo não mostra colchete", async ({ page }) => {
  const selos = await page.locator(".react-flow__node-etapa").evaluateAll((ns) => ns.flatMap((n) => [...n.querySelectorAll("span")].map((s) => (s.textContent ?? "").trim()).filter((t) => /^\[/.test(t) && t.length <= 3)));
  expect(selos).toEqual([]);
});
