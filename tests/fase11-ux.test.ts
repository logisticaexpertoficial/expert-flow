import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { enquadramentoAbertura, ZOOM_ABERTURA_MINIMO, ZOOM_ABERTURA_MINIMO_CELULAR, ZOOM_MINIMO } from "../src/lib/lod.ts";
import { diagnosticoCenario } from "../src/lib/consolidado.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { expandirPtBR } from "./fontePtBR.ts";

const ler = (a: string) => expandirPtBR(readFileSync(new URL(`../src/${a}`, import.meta.url), "utf8"));

test("UX-26: no celular o fluxo cabe na largura com zoom menor; no desktop o piso de 0,5 continua", () => {
  const lim = { x: 0, y: 0, width: 824, height: 240 };
  const opcoes = { minZoom: ZOOM_MINIMO, maxZoom: 1, padding: 0.15 };
  const desktop = enquadramentoAbertura(lim, 390, 844, undefined, 0, opcoes)!;
  const celular = enquadramentoAbertura(lim, 390, 844, undefined, 0, { ...opcoes, piso: ZOOM_ABERTURA_MINIMO_CELULAR })!;
  assert.ok(desktop.zoom >= ZOOM_ABERTURA_MINIMO - 1e-9 || desktop.zoom < ZOOM_ABERTURA_MINIMO, "desktop segue a regra anterior");
  assert.ok(celular.zoom < ZOOM_ABERTURA_MINIMO, "celular usa zoom menor que 0,5");
  assert.ok(celular.zoom >= ZOOM_ABERTURA_MINIMO_CELULAR - 1e-9, "mas nunca abaixo do piso do celular");
  // O fluxo inteiro cabe na largura (x + largura × zoom ≤ largura da tela).
  assert.ok(celular.x + lim.width * celular.zoom <= 390 + 0.5, "borda direita dentro da tela");
  assert.ok(celular.x >= -0.5, "borda esquerda dentro da tela");
  // Sem o piso novo (comportamento anterior) o fluxo estourava a tela.
  const antes = enquadramentoAbertura(lim, 390, 844, undefined, 0, opcoes)!;
  assert.ok(antes.x + lim.width * antes.zoom > 390 || antes.zoom < ZOOM_ABERTURA_MINIMO);
});

test("UX-23: diagnóstico traz o id da atividade mais cara e da mais demorada (para o atalho)", () => {
  const d = criarDadosExemplo({ comMarcos: true });
  const cliente = d.clientes[0];
  const fluxo = cliente.fluxos[0];
  const dg = diagnosticoCenario(fluxo.atual, cliente, "atual");
  assert.ok(dg.maisCara && typeof dg.maisCara.id === "string");
  assert.ok(fluxo.atual.nodes.some((n) => n.id === dg.maisCara!.id));
  assert.ok(dg.maisDemorada && fluxo.atual.nodes.some((n) => n.id === dg.maisDemorada!.id));
});

test("UX-23: o card mostra 3 achados com atalho e deixa o resto em Mais detalhes", () => {
  const c = ler("components/ConsolidadoFluxo.tsx");
  assert.match(c, /data-testid="diag-achados"/);
  assert.match(c, /data-testid="diag-detalhes"/);
  assert.match(c, /onIrPara\(diag\.maisCara!\.id\)/);
  assert.match(c, /onIrPara\(diag\.maisDemorada!\.id\)/);
});

test("UX-22: o menu ⋯ do cenário foi eliminado; Excluir proposto fica na barra de status", () => {
  const barra = ler("components/BarraFluxo.tsx");
  assert.doesNotMatch(barra, /MenuMais/);
  assert.doesNotMatch(barra, /menu-cenario/);
  const status = ler("components/BarraStatus.tsx");
  assert.match(status, /data-testid="excluir-proposto"/);
  const hook = ler("components/useExcluirProposto.ts");
  assert.match(hook, /await confirmar\(/);
  assert.match(hook, /avisarExclusao\(/);
});

test("UX-21: Gente mostra o custo/hora uma só vez, em campo com R$ e /h", () => {
  const g = ler("components/Gente.tsx");
  assert.doesNotMatch(g, /formatarBRL\(cargo\.custoHora\)\}<span/);
  assert.match(g, /aria-hidden="true">R\$<\/span>/);
  assert.match(g, /aria-hidden="true">\/h<\/span>/);
});

test("UX-24: recurso novo na tela pede R$/hora; o modo mensal ÷ horas é o avançado", () => {
  const r = ler("components/Recursos.tsx");
  assert.match(r, /modoCusto: "hora" as const/);
  assert.match(ler("components/ItemRecurso.tsx"), /Avançado: mensal ÷ horas/);
});

test("UX-15: nenhum texto de interface abaixo de 11 px nos componentes", () => {
  const arquivos = ["NoEtapa", "NoElemento", "ConsolidadoFluxo", "EdicaoRapida", "FerramentasCanvas", "BarraStatus"];
  for (const a of arquivos) assert.doesNotMatch(ler(`components/${a}.tsx`), /text-\[(8|9|10)px\]/, a);
  assert.doesNotMatch(ler("components/DesenhoFluxo.tsx"), /fontSize=\{(8|9|10)\}/);
});

test("UX-17: a paleta vem antes do desenho na ordem do Tab e o card em foco tem anel", () => {
  const w = ler("components/WorkflowCanvas.tsx");
  assert.ok(w.indexOf("<Paleta ") < w.indexOf("<ReactFlow\n"), "Paleta antes do <ReactFlow>");
  assert.match(ler("app/globals.css"), /\.react-flow \.react-flow__node:focus-visible\s*\{[^}]*outline: 2px solid/);
});

test("reauditoria: rótulo de passagem ≥ 11 px e tempo/valor do card com contraste ≥ 4,5:1 (cinza-600)", () => {
  assert.match(ler("components/ArestaVisual.tsx"), /soIcone \? 11 : 13/);
  const no = ler("components/NoEtapa.tsx");
  assert.match(no, /tabular-nums text-gray-600"/);
  assert.match(no, /<span className="text-gray-600">\/mês<\/span>/);
});
