import assert from "node:assert/strict";
import { test } from "node:test";
import { alternarPeloSelect, parcialCargoRapido, resumoVinculos, taxaExibida, vinculadosValidos } from "../src/lib/edicaoRapida.ts";

const cargos = [
  { id: "a", nome: "Analista", custoHora: 80 },
  { id: "g", nome: "Gerente", custoHora: 150 },
];

test("cargo na edição rápida nunca grava sobrescrita de R$/h", () => {
  assert.deepEqual(parcialCargoRapido("g"), { cargoId: "g", custoHoraManual: null });
  assert.deepEqual(parcialCargoRapido(null), { cargoId: null });
  assert.ok(!("custoHoraManual" in parcialCargoRapido(null)));
});

test("R$/h exibido vem do cargo em Gente (ou do painel, se lá foi sobrescrito)", () => {
  assert.deepEqual(taxaExibida({ cargoId: "a", custoHoraManual: null }, cargos), { valor: 80, origem: "cargo" });
  assert.deepEqual(taxaExibida({ cargoId: "g", custoHoraManual: null }, cargos), { valor: 150, origem: "cargo" });
  assert.deepEqual(taxaExibida({ cargoId: "a", custoHoraManual: 95 }, cargos), { valor: 95, origem: "manual" });
  assert.deepEqual(taxaExibida({ cargoId: null, custoHoraManual: null }, cargos), { valor: null, origem: "nenhuma" });
  assert.deepEqual(taxaExibida({ cargoId: "sumiu", custoHoraManual: null }, cargos), { valor: null, origem: "nenhuma" });
});

test("resumo compacto do select de vínculo", () => {
  assert.equal(resumoVinculos([]), "— nenhum —");
  assert.equal(resumoVinculos([], "Cadastre em Recursos"), "Cadastre em Recursos");
  assert.equal(resumoVinculos(["ERP"]), "ERP");
  assert.equal(resumoVinculos(["ERP", "Robô", "WMS"]), "ERP +2");
});

test("escolher no select alterna o vínculo sem duplicar; ids órfãos são ignorados", () => {
  assert.deepEqual(alternarPeloSelect(undefined, "r1"), ["r1"]);
  assert.deepEqual(alternarPeloSelect(["r1"], "r2"), ["r1", "r2"]);
  assert.deepEqual(alternarPeloSelect(["r1", "r2"], "r1"), ["r2"]);
  assert.deepEqual(alternarPeloSelect(["r1", "r1"], "r1"), []);
  const cad = [{ id: "r1", nome: "A" }, { id: "r2", nome: "B" }];
  assert.deepEqual(vinculadosValidos(["r2", "x", "r1", "r2"], cad).map((x) => x.id), ["r2", "r1"]);
  assert.deepEqual(vinculadosValidos(undefined, cad), []);
});
