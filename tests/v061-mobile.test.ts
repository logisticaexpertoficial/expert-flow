import assert from "node:assert/strict";
import { test } from "node:test";
import { layoutInicial, layoutParaGravar, LAYOUT_PADRAO } from "../src/lib/preferencias.ts";

test("v0.6.1: no celular navegação e painel começam fechados, mesmo com preferência salva aberta", () => {
  assert.deepEqual(layoutInicial({ nav: true, painel: true }, true), { nav: false, painel: false });
  assert.deepEqual(layoutInicial({ nav: true, painel: false }, false), { nav: true, painel: false });
  assert.deepEqual(layoutInicial(LAYOUT_PADRAO, true), LAYOUT_PADRAO);
});

test("v0.6.1: abrir/fechar no celular não sobrescreve a preferência do computador", () => {
  assert.deepEqual(layoutParaGravar({ nav: false, painel: true }, { nav: true, painel: false }, true), { nav: true, painel: false });
  assert.deepEqual(layoutParaGravar({ nav: false, painel: true }, { nav: true, painel: false }, false), { nav: false, painel: true });
});
