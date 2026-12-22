import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { formatarBRL, formatarBRLCompacto, formatarVariacao } from "../src/lib/formato.ts";

const nb = (s: string) => s.replace(/ /g, " ");

test("Etapa 4: nunca mostra −R$ 0,00 (−0 e ruído abaixo de meio centavo)", () => {
  for (const v of [0, -0, 0.004, -0.004, -1e-12, 5e-17]) assert.equal(nb(formatarBRL(v)), "R$ 0,00", String(v));
  assert.equal(nb(formatarBRL(-0.005)), "−R$ 0,01", "meio centavo é valor, não ruído");
  assert.equal(nb(formatarBRL(-1234.5)), "−R$ 1.234,50");
  assert.equal(nb(formatarBRL(1234.5, "mês")), "R$ 1.234,50/mês");
  assert.equal(nb(formatarBRL(NaN)), "R$ 0,00");
  assert.equal(nb(formatarVariacao(-1e-12)), "R$ 0,00");
});

test("Etapa 4: o formato compacto não mudou (canvas)", () => {
  assert.equal(nb(formatarBRLCompacto(15980)), "R$ 16 mil");
  assert.equal(nb(formatarBRLCompacto(9999.4)), "R$ 9.999");
});

test("Etapa 4: o formato abreviado só existe no canvas e na lista lateral; painéis mostram o valor completo", () => {
  const permitidos = new Set(["NoEtapa.tsx", "NoElemento.tsx", "ConsolidadoFluxo.tsx", "ListaFluxos.tsx"]);
  const usam = readdirSync("src/components").filter((f) => f.endsWith(".tsx")).filter((f) => /formatarBRL(Canvas|Compacto)\(/.test(readFileSync(`src/components/${f}`, "utf8")));
  for (const f of usam) assert.ok(permitidos.has(f), `${f} usa valor abreviado fora do canvas`);
});

test("Etapa 4: Visão do cliente mostra o total completo e a lista lateral guarda o valor exato no tooltip", () => {
  const vc = readFileSync("src/components/VisaoCliente.tsx", "utf8");
  assert.doesNotMatch(vc, /formatarBRLCompacto/);
  const lista = readFileSync("src/components/ListaFluxos.tsx", "utf8");
  assert.match(lista, /data-testid="lista-fluxo-total" title=\{formatarBRL\(/);
});
