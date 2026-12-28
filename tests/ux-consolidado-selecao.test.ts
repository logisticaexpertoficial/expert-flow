import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// GAP 6: com atividade selecionada o consolidado sai de cena; a faixa de boas-vindas respeita o cliente aberto.
const ler = (caminho: string) => readFileSync(new URL(caminho, import.meta.url), "utf8");

test("consolidado não é renderizado com atividade selecionada e não tem mais a prop recolhido", () => {
  assert.match(ler("../src/components/WorkflowCanvas.tsx"), /\{!selecionada && !\(asideAberto && !aresta\) && \(\s*<ConsolidadoFluxo/);
  assert.doesNotMatch(ler("../src/components/ConsolidadoFluxo.tsx"), /recolhido[?:=]/);
});

test("boas-vindas só aparece em cliente sem fluxo desenhado, sem gravar a dispensa por isso", () => {
  const pagina = ler("../src/app/app/page.tsx");
  assert.match(pagina, /boasVindas && !clienteTemFluxoDesenhado\(cliente\) && <BoasVindas/);
  assert.equal(pagina.match(/setItem\(CHAVE_BOAS_VINDAS/g)?.length, 1, "só o fechar grava");
});
