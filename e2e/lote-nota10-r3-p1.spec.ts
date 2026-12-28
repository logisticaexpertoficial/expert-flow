import { expect, test } from "@playwright/test";

const brl = /R\$\s*([\d.]+,\d{2})/g;

function valoresEmCentavos(texto: string): number[] {
  return Array.from(texto.matchAll(brl), (m) => Number(m[1].replace(/[.,]/g, "")));
}

test("alterações na cópia do armazém fecham nas atividades, nos totais e no relatório", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("opsbp:onboarding:v1", "dispensado");
    localStorage.setItem("opsbp:layout:v1", JSON.stringify({ nav: true, painel: true }));
  });
  await page.goto("/app");
  await page.getByRole("button", { name: "Modelos por área" }).click();
  await page.getByRole("button", { name: /^Ver exemplo: Armazém de referência/ }).click();
  await page.getByRole("combobox", { name: "Fluxo", exact: true }).selectOption({ label: "1. Recebimento" });
  await page.getByRole("button", { name: "Criar cópia", exact: true }).click();
  await page.getByRole("dialog", { name: "Definir nome" }).getByRole("button", { name: "Confirmar" }).click();
  await page.getByRole("button", { name: "1. Recebimento", exact: true }).click();

  const cenarios = page.getByRole("group", { name: "Cenário e comparação" });
  const comparativo = cenarios.getByRole("button", { name: "Atual × Proposto", exact: true });
  const proposto = cenarios.getByRole("button", { name: "Proposto", exact: true });
  const tabela = page.getByRole("table", { name: "Comparativo por atividade", exact: true });
  const economia = page.getByTestId("comparativo-economia-total");

  async function conferirComparativo() {
    await comparativo.click();
    await expect(tabela).toBeVisible();
    const somas = [0, 0];
    const linhas = tabela.locator("tbody tr").or(tabela.getByRole("row", { name: /^Mensalidades, equipamentos/ }));
    for (const linha of await linhas.all()) {
      const celulas = await linha.getByRole("cell").allTextContents();
      for (const lado of [0, 1]) {
        somas[lado] += valoresEmCentavos(celulas[celulas.length - 3 + lado])[0] ?? 0;
      }
    }
    const total = tabela.getByRole("row", { name: /^Total \/ mês/ });
    const [a, p] = valoresEmCentavos(await total.innerText());
    expect(somas).toEqual([a, p]);
    const totais = page.getByRole("table", { name: /^Comparativo de totais/ });
    expect(valoresEmCentavos(await totais.getByRole("row", { name: /^Total \/ mês/ }).innerText()).slice(0, 2)).toEqual([a, p]);
    const mensal = a - p;
    expect(valoresEmCentavos(await economia.innerText())[0]).toBe(mensal);
    const decomposicao = economia.getByTestId("decomposicao-economia");
    const parcelas = await decomposicao.innerText();
    const [pessoas, custos, liquido] = valoresEmCentavos(parcelas);
    expect(parcelas.includes(" + ") ? pessoas + custos : pessoas - custos).toBe(liquido);
    expect(liquido).toBe(mensal);
    await expect(tabela.getByRole("row", { name: /Validar ASN/ }).getByRole("cell").nth(3)).toHaveText(/113,50/);
    return { proposto: p, mensal };
  }

  const antes = await conferirComparativo();
  await proposto.click();
  const sugestoes = page.getByTestId("sugestoes-automacao");
  if (!(await sugestoes.isVisible())) await page.getByText("Análise e sugestões", { exact: true }).click();
  const aplicar = sugestoes.getByRole("button", { name: /^Aplicar sugestão/ });
  const custoPainel = page.getByRole("region", { name: "Custo total mensal" });
  let totalAoVivo = antes.proposto;
  for (let i = 1; i <= 3; i++) {
    await aplicar.first().click();
    await expect(sugestoes.locator("li[data-estado='aplicada']")).toHaveCount(i);
    const [atualizado] = valoresEmCentavos(await custoPainel.innerText());
    expect(atualizado).toBeLessThan(totalAoVivo);
    totalAoVivo = atualizado;
  }
  await expect(page.getByRole("status")).toHaveText("Salvo neste navegador");
  const depois = await conferirComparativo();
  expect(depois.proposto).toBe(totalAoVivo);
  expect(depois.mensal).toBeGreaterThan(antes.mensal);

  await page.reload();
  await expect(comparativo).toBeVisible();
  expect(await conferirComparativo()).toEqual(depois);

  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("link", { name: "Relatório para o cliente" }).click();
  const manchete = page.getByTestId("capa-manchete");
  await expect(manchete).toBeVisible();
  expect(valoresEmCentavos(await manchete.innerText())).toEqual([12 * depois.mensal, depois.mensal]);
  const quadro = page.getByTestId("quadro-executivo");
  const totalRelatorio = quadro.getByRole("row", { name: /^Total \(R\$\/mês\)/ });
  expect(valoresEmCentavos(await totalRelatorio.getByRole("cell").nth(2).innerText())).toEqual([depois.proposto]);

  await page.getByRole("link", { name: /Voltar ao Expert Flow/ }).click();
  await proposto.click();
  if (!(await sugestoes.isVisible())) await page.getByText("Análise e sugestões", { exact: true }).click();
  const desfazer = sugestoes.getByRole("button", { name: /^Desfazer sugestão/ });
  await expect(desfazer).toHaveCount(3);
  for (let restantes = 2; restantes >= 0; restantes--) {
    await desfazer.first().click();
    await expect(desfazer).toHaveCount(restantes);
    const [atualizado] = valoresEmCentavos(await custoPainel.innerText());
    expect(atualizado).toBeGreaterThan(totalAoVivo);
    totalAoVivo = atualizado;
  }
  await expect(page.getByRole("status")).toHaveText("Salvo neste navegador");
  expect(await conferirComparativo()).toEqual(antes);
});
