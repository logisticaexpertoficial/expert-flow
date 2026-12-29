import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expandirPtBR } from "./fontePtBR.ts";
import { fonteDistante, fonteValorDistante, tamanhoPontoDistante } from "../src/lib/lod.ts";

// GAP 2: pendência na face da caixa é só um ponto âmbar (texto no tooltip); o aviso em texto fica no consolidado.
const noEtapa = expandirPtBR(readFileSync(new URL("../src/components/NoEtapa.tsx", import.meta.url), "utf8"));
const consolidado = expandirPtBR(readFileSync(new URL("../src/components/ConsolidadoFluxo.tsx", import.meta.url), "utf8"));
const pontos = (fonte: string) => fonte.match(/<PontoPendente\b[^>]*\/>/g) ?? [];

test("ponto pendente: âmbar, 2,5 × 2,5, com papel de imagem, nome acessível e o que falta no title", () => {
  const def = noEtapa.match(/function PontoPendente[\s\S]*?\n}\n/)?.[0] ?? "";
  assert.match(def, /role="img"/);
  assert.match(def, /aria-label="Dados de custo pendentes"/);
  assert.match(def, /title=\{texto\}/);
  for (const classe of ["h-2.5", "w-2.5", "rounded-full", "bg-amber-400"]) assert.ok(def.includes(classe), classe);
});

test("face da caixa: resumo distante e modo completo usam o ponto, sem 'Pendente' nem situacao.texto visível", () => {
  assert.equal(pontos(noEtapa).length, 2);
  assert.ok(pontos(noEtapa).every((p) => p.includes("texto={situacao.texto}")));
  assert.ok(pontos(noEtapa).some((p) => p.includes('testId="valor-distante"')));
  assert.doesNotMatch(noEtapa, />\s*Pendente\s*</);
  assert.doesNotMatch(noEtapa, />\s*\{situacao\.texto\}\s*</);
});

test("ponto no resumo de longe escala com a fonte do valor (≈0,6em); no modo completo fica fixo", () => {
  const distante = pontos(noEtapa).find((p) => p.includes('testId="valor-distante"')) ?? "";
  const completo = pontos(noEtapa).find((p) => !p.includes('testId="valor-distante"')) ?? "";
  assert.match(distante, /tamanho=\{tamanhoPontoDistante\(fonteValor\)\}/);
  assert.doesNotMatch(completo, /tamanho=/);
  const naTela = (z: number) => tamanhoPontoDistante(fonteValorDistante(fonteDistante(z))) * z;
  assert.equal(tamanhoPontoDistante(37), 22);
  assert.equal(naTela(0.25), 5.5, "zoom mínimo: 2,2× os 2,5 px do ponto fixo");
  for (const z of [0.4, 0.5, 0.6, 0.7, 0.8, 0.85]) assert.ok(naTela(z) >= 8, `@${z}: ${naTela(z)} px`);
});

test("ganchos de teste mantidos e consolidado informa completude sem aviso redundante", () => {
  assert.match(noEtapa, /data-testid="badge-custo"/);
  assert.match(noEtapa, /data-testid=\{distante \? undefined : "badge-custo"\}/);
  assert.equal(noEtapa.match(/data-situacao=\{situacao\.estado\}/g)?.length, 2);
  assert.doesNotMatch(consolidado, /⚠ \{plural\(c\.incompletas, "incompleta", "incompletas"\)\}/);
  assert.ok(consolidado.includes("Sem dados de custo"));
  assert.ok(consolidado.includes("parcial"));
});
