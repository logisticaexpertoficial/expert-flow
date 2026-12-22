import { test } from "node:test";
import assert from "node:assert/strict";
import { enquadramentoLivre } from "../src/lib/lod.ts";

const entrePaineis = { esquerda: 170, topo: 20, direita: 940, base: 680 };
const abaixo = { esquerda: 20, topo: 520, direita: 1180, base: 680 };
const naTela = (l: { x: number; y: number; width: number; height: number }, vp: { x: number; y: number; zoom: number }) => ({
  esquerda: vp.x + l.x * vp.zoom, direita: vp.x + (l.x + l.width) * vp.zoom, topo: vp.y + l.y * vp.zoom, base: vp.y + (l.y + l.height) * vp.zoom,
});

test("fluxo inteiro cabe na área escolhida, sem encostar nos painéis", () => {
  const l = { x: 40, y: 120, width: 1330, height: 260 };
  const t = naTela(l, enquadramentoLivre(l, [entrePaineis, abaixo])!);
  const dentro = [entrePaineis, abaixo].some((a) => t.esquerda >= a.esquerda - 1e-6 && t.direita <= a.direita + 1e-6 && t.topo >= a.topo - 1e-6 && t.base <= a.base + 1e-6);
  assert.ok(dentro, JSON.stringify(t));
});

test("escolhe a área em que o fluxo fica maior e nunca amplia além de 100%", () => {
  const largo = enquadramentoLivre({ x: 0, y: 0, width: 1400, height: 120 }, [entrePaineis, abaixo])!;
  assert.ok(largo.y >= abaixo.topo, "fluxo largo e baixo vai para a faixa de baixo");
  assert.equal(enquadramentoLivre({ x: 0, y: 0, width: 100, height: 60 }, [entrePaineis])!.zoom, 1);
});

test("fluxo grande demais para ler inteiro: null (fica a abertura legível)", () => {
  assert.equal(enquadramentoLivre({ x: 0, y: 0, width: 9000, height: 400 }, [entrePaineis, abaixo]), null);
});
