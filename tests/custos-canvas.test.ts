import { test } from "node:test";
import assert from "node:assert/strict";
import { criarCacheCustosCanvas } from "../src/lib/custosCanvas.ts";
import { custoEtapa } from "../src/lib/custos.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { tipoDoNo } from "../src/lib/elementos.ts";

test("canvas: custo idêntico à função original e reutilizado após mover ou selecionar", () => {
  const cliente = criarDadosExemplo().clientes[0];
  const cenario = cliente.fluxos[0].atual;
  const calcular = criarCacheCustosCanvas(cliente);
  const mapa = calcular(cenario);
  assert.equal(calcular(cenario), mapa);
  const movido = { ...cenario, nodes: cenario.nodes.map((n) => ({ ...n, position: { x: n.position.x + 50, y: n.position.y }, selected: true })) };
  const depois = calcular(movido);
  for (const no of cenario.nodes.filter((n) => tipoDoNo(n) === "etapa")) {
    assert.deepEqual(mapa.get(no.id), custoEtapa(no, cliente));
    assert.equal(depois.get(no.id), mapa.get(no.id));
  }
});

test("canvas: editar atividade ou cadastro invalida o custo correspondente", () => {
  const cliente = criarDadosExemplo().clientes[0];
  const cenario = cliente.fluxos[0].atual;
  const no = cenario.nodes.find((n) => tipoDoNo(n) === "etapa")!;
  const calcular = criarCacheCustosCanvas(cliente);
  const antes = calcular(cenario).get(no.id);
  const editado = { ...no, data: { ...no.data, tempoMinutos: no.data.tempoMinutos + 1 } };
  const novo = { ...cenario, nodes: cenario.nodes.map((n) => n.id === no.id ? editado : n) };
  assert.notEqual(calcular(novo).get(no.id), antes);
  assert.deepEqual(calcular(novo).get(no.id), custoEtapa(editado, cliente));
  const cadastro = { ...cliente, cargos: cliente.cargos.map((c) => ({ ...c, custoHora: c.custoHora + 1 })) };
  assert.deepEqual(criarCacheCustosCanvas(cadastro)(cenario).get(no.id), custoEtapa(no, cadastro));
});
