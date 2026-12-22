import { test } from "node:test";
import assert from "node:assert/strict";
import {
  criarPacoteConsultor,
  EXTENSAO_PACOTE_CONSULTOR,
  lerPacoteConsultor,
  marcaPrecisaConfirmar,
  mesclarModelos,
  nomeArquivoPacoteConsultor,
} from "../src/lib/pacoteConsultor.ts";
import { criarModeloUsuario, usarModeloNoCliente } from "../src/lib/modelosUsuario.ts";
import { MARCA_VAZIA } from "../src/lib/marca.ts";
import { fluxoDeRascunho, lerRascunho } from "../src/lib/rascunho.ts";
import { criarCliente } from "../src/lib/operacoes.ts";
import { validarCliente } from "../src/lib/validacao.ts";
import { criarPacote } from "../src/lib/compartilhar.ts";

// Punch 10 — pacote do consultor (.obp-consultor): "Meus modelos" + marca, ida e volta.

const LOGO = "data:image/png;base64,iVBORw0KGgo=";
const MARCA = { nome: "Ana Souza", empresa: "Logística Pro", contato: "ana@exemplo.com.br", logo: LOGO };

function modelos() {
  const cli = criarCliente("Origem");
  cli.cargos = [{ id: "c1", nome: "Conferente", custoHora: 32.5 }];
  const f1 = fluxoDeRascunho(lerRascunho("Receber NF [Conferente] (10 min, 300x/mês)\nConferir volumes [Conferente] (20 min)", cli), cli);
  const f2 = fluxoDeRascunho(lerRascunho("Separar pedido (8 min, 500x/mês)\nEmbalar", cli), cli);
  cli.fluxos = [f1, f2];
  return { cli, lista: [criarModeloUsuario(cli, f1.id, "Recebimento"), criarModeloUsuario(cli, f2.id, "Expedição")] };
}

test("pacote do consultor: ida e volta preserva modelos (fluxos, cargos, custos) e marca com logo", () => {
  const { lista } = modelos();
  const p = criarPacoteConsultor(lista, MARCA);
  const texto = JSON.stringify(p, null, 2);
  const r = lerPacoteConsultor(texto);
  assert.ok(r.ok, r.ok ? "" : r.erros.join());
  assert.equal(r.valor.descartados, 0);
  assert.deepEqual(r.valor.marca, MARCA);
  assert.deepEqual(
    r.valor.modelos.map((m) => [m.id, m.nome, m.fluxoId]),
    lista.map((m) => [m.id, m.nome, m.fluxoId]),
  );
  assert.deepEqual(r.valor.modelos[0].cliente, lista[0].cliente, "cliente reduzido idêntico");
  for (const m of r.valor.modelos) assert.ok(validarCliente(m.cliente).ok);
  // Usável em outro cliente/navegador: gera fluxo com id novo e leva o cargo com custo.
  const destino = criarCliente("Destino");
  const u = usarModeloNoCliente(destino, r.valor.modelos[0]);
  assert.ok(u.cliente.fluxos.some((f) => f.id === u.fluxoId));
  assert.equal(u.cliente.cargos.find((c) => c.nome === "Conferente")?.custoHora, 32.5);
  assert.match(nomeArquivoPacoteConsultor(new Date("2026-10-27T12:00:00Z")), /^consultor-2026-10-27\.obp-consultor$/);
  assert.equal(EXTENSAO_PACOTE_CONSULTOR, ".obp-consultor");
});

test("pacote do consultor: importar duas vezes não duplica; nada é apagado", () => {
  const { lista } = modelos();
  const existentes = [lista[0]];
  const m1 = mesclarModelos(existentes, lista);
  assert.equal(m1.novos, 1);
  assert.equal(m1.repetidos, 1);
  assert.equal(m1.modelos.length, 2);
  const m2 = mesclarModelos(m1.modelos, lista);
  assert.equal(m2.novos, 0);
  assert.equal(m2.modelos.length, 2);
});

test("pacote do consultor: marca diferente pede confirmação; vazia/igual não", () => {
  assert.equal(marcaPrecisaConfirmar(MARCA_VAZIA, MARCA), false);
  assert.equal(marcaPrecisaConfirmar(MARCA, { ...MARCA }), false);
  assert.equal(marcaPrecisaConfirmar(MARCA, { ...MARCA, nome: "Outro" }), true);
  assert.equal(marcaPrecisaConfirmar(MARCA, MARCA_VAZIA), false);
});

test("pacote do consultor: arquivos errados dão mensagem clara; itens corrompidos são ignorados", () => {
  const { cli, lista } = modelos();
  const erro = (t: string) => {
    const r = lerPacoteConsultor(t);
    assert.equal(r.ok, false);
    return r.ok ? "" : r.erros.join(" ");
  };
  assert.match(erro("não é json"), /JSON/);
  assert.match(erro(JSON.stringify({ app: "outro" })), /não é do Expert Flow/);
  assert.match(erro(JSON.stringify(criarPacote(cli, cli.fluxos[0].id))), /compartilhado/);
  assert.match(erro(JSON.stringify({ app: "ops-blueprint-br", versao: 3, clientes: [] })), /backup/);
  assert.match(erro(JSON.stringify({ ...criarPacoteConsultor([], MARCA_VAZIA) })), /vazio/);
  assert.match(erro(JSON.stringify({ ...criarPacoteConsultor(lista, MARCA), versao: 999 })), /não suportada/);
  const sujo = { ...criarPacoteConsultor(lista, { ...MARCA, logo: "javascript:alert(1)" }), modelos: [...lista, { id: 1 }, null, { id: "x", nome: "y", cliente: {} }] };
  const r = lerPacoteConsultor(JSON.stringify(sujo));
  assert.ok(r.ok);
  assert.equal(r.valor.modelos.length, 2);
  assert.equal(r.valor.descartados, 3);
  assert.equal(r.valor.marca.logo, null, "logo inválido nunca entra");
});
