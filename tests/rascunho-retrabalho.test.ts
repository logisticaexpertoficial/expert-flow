import { test } from "node:test";
import assert from "node:assert/strict";
import { lerRascunho, rascunhoParaCenario, resumoRascunho } from "../src/lib/rascunho.ts";

const cad = { cargos: [], sistemas: [] };
const gerar = (texto: string) => {
  const lido = lerRascunho(texto, cad);
  const c = rascunhoParaCenario(lido, cad);
  const nome = (id: string) => c.nodes.find((n) => n.id === id)!.data.label;
  return { lido, c, ligacoes: c.edges.map((e) => `${nome(e.source)} ${e.data?.tipo === "retorno" ? "↩" : "→"} ${nome(e.target)}`) };
};

test("'Se …, volta ao passo 2' é só uma ligação de retorno rotulada, sem caixa nova", () => {
  const { lido, c, ligacoes } = gerar("Expedição\n1. Separar pedido\n2. Conferir volumes\n3. Se peso errado, volta ao passo 2\n4. Carregar caminhão");
  assert.ok(!c.nodes.some((n) => /voltar/i.test(n.data.label)));
  assert.ok(ligacoes.includes("Peso errado? ↩ Conferir volumes"));
  assert.ok(ligacoes.includes("Peso errado? → Carregar caminhão"));
  assert.equal(c.edges.find((e) => e.data?.tipo === "retorno")!.data!.rotulo, "Sim");
  assert.equal(resumoRascunho(lido, c).atividades, 3);
});

test("ação com retrabalho ('corrigir e voltar ao passo 1') retorna e não segue adiante", () => {
  const { ligacoes } = gerar("A\n1. Digitar pedido\n2. Se houver erro, corrigir e voltar ao passo 1\n3. Enviar pedido");
  assert.ok(ligacoes.includes("Corrigir ↩ Digitar pedido"));
  assert.ok(!ligacoes.includes("Corrigir → Enviar pedido"));
});

test("o passo citado é o número escrito na lista, mesmo com linhas de 'Senão' no meio", () => {
  const { ligacoes } = gerar("A\n1. Separar pedido\n2. Se houver divergência, avisar o comprador\n3. Senão, emitir nota\n4. Conferir carga\n5. Se faltar item, volta ao passo 4\n6. Expedir carga");
  assert.ok(ligacoes.some((l) => l.endsWith("↩ Conferir carga")), ligacoes.join("\n"));
});

test("passo de destino inexistente: avisa e mantém a intenção visível no desenho", () => {
  const { lido, c } = gerar("A\n1. Separar pedido\n2. Se errado, volta ao passo 9\n3. Expedir carga");
  assert.ok(lido.avisos.some((a) => /passo 9.*não existe/.test(a)));
  assert.ok(c.nodes.some((n) => n.data.label === "Voltar ao passo 9"));
});

test("os dois ramos voltam: nenhum elemento fica solto", () => {
  const { c } = gerar("A\n1. Separar pedido\n2. Conferir pedido\n3. Se errado, volta ao passo 1\n4. Senão, volta ao passo 2\n5. Expedir carga");
  const comEntrada = new Set(c.edges.map((e) => e.target));
  assert.deepEqual(c.nodes.filter((n) => n.type !== "inicio" && !comEntrada.has(n.id)), []);
});
