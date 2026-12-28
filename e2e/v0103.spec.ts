import { expect, test, type Page } from "@playwright/test";

async function conferirDesenho(page: Page) {
  await expect.poll(() => page.evaluate(() => {
    const tela = document.querySelector(".react-flow")!.getBoundingClientRect();
    const paineis = Array.from(document.querySelectorAll(".react-flow__panel.top.left, [data-testid=ferramentas-canvas], [data-testid=consolidado-fluxo], [data-painel-cadastro]"), el => el.getBoundingClientRect());
    return Array.from(document.querySelectorAll(".react-flow__node-etapa, [data-testid=nome-raia], [data-testid=rollup-raia]")).filter(el => {
      const r = el.getBoundingClientRect();
      return r.left < tela.left || r.right > tela.right || r.top < tela.top || r.bottom > tela.bottom ||
        paineis.some(p => r.right > p.left && r.left < p.right && r.top < p.bottom && r.bottom > p.top);
    }).map(el => el.textContent);
  })).toEqual([]);
}

test("PCP cabe com as gavetas e mantém o cabeçalho em uma linha", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", e => erros.push(e.message));
  page.on("console", m => { if (m.text().includes("NaN")) erros.push(m.text()); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: false }));
  });
  await page.goto("/app");
  const botao = (name: string) => page.getByRole("button", { name, exact: true });
  await botao("Modelos por área").click();
  await botao("Criar em novo cliente: PCP — do plano à ordem de produção").click();
  await botao("Confirmar").click();
  await expect(page.getByTestId("barra-fluxo")).toContainText("PCP");
  await expect(page.locator(".react-flow__node-etapa").first()).toBeVisible();
  await expect(page.getByTestId("nome-raia")).toHaveCount(3);
  await expect(page.getByTestId("rollup-raia")).toHaveCount(3);
  await conferirDesenho(page);
  for (const acao of ["Mostrar", "Ocultar"]) {
    await botao(acao + " painel do fluxo").click();
    await conferirDesenho(page);
  }
  await page.getByTestId("topo-gente").click();
  await expect(page.getByTestId("painel-cadastro")).toBeVisible();
  await conferirDesenho(page);
  await botao("Fechar cadastro").click();
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const acao of ["Ocultar", "Mostrar"]) {
    await expect.poll(() => page.getByTestId("barra-fluxo").evaluate(barra => {
      const topo = barra.closest("header")!;
      const centros = Array.from(topo.querySelectorAll("button:not(h1 button)"), b => b.getBoundingClientRect())
        .filter(r => r.width > 1 && r.height > 1).map(r => r.top + r.height / 2);
      return [topo.scrollWidth - topo.clientWidth, document.documentElement.scrollWidth - innerWidth, Math.round(Math.max(...centros) - Math.min(...centros))];
    })).toEqual([0, 0, 0]);
    await botao(acao + " navegação").click();
  }
  await page.getByTestId("consolidado-pilula").click();
  const custo = page.getByTestId("consolidado-fluxo");
  await expect(custo.getByTestId("decomposicao-economia")).toHaveCount(0);
  await custo.getByRole("button", { name: /Proposto economiza/ }).click();
  await page.getByTestId("consolidado-pilula").click();
  await expect(custo.getByTestId("decomposicao-economia").locator("dd")).toHaveCount(3);
  expect(erros).toEqual([]);
});

test("alças continuam montadas em repouso, no hover e ao conectar", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("opsbp:onboarding:v1", "dispensado"));
  await page.goto("/app");
  const no = page.locator(".react-flow__node-etapa").first();
  const alcas = no.locator(".react-flow__handle");
  await expect(alcas).toHaveCount(4);
  await expect(alcas.first()).toHaveCSS("opacity", "0");
  await no.hover();
  await expect(alcas.first()).toHaveCSS("opacity", "1");
  await page.getByRole("button", { name: "Conectar", exact: true }).click();
  await expect(alcas.first()).toHaveCSS("opacity", "1");
});
