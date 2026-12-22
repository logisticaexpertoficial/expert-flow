import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { criarPacote } from "../src/lib/compartilhar.ts";
import { resumoCliente } from "../src/lib/cliente.ts";
import { criarElemento } from "../src/lib/elementos.ts";
import { criarDadosExemplo } from "../src/lib/exemplo.ts";
import { criarCliente, criarFluxo } from "../src/lib/operacoes.ts";
import { resumoExecutivo } from "../src/lib/relatorio.ts";
import { escolherDados, guardarPendente, lerPendente, lerRegistro, type Registro } from "../src/lib/storage.ts";
import { aplicarSugestao, desfazerSugestao, sugestaoFoiAlteradaManualmente, sugestoesAutomacao } from "../src/lib/sugestoes.ts";
import { validarCliente } from "../src/lib/validacao.ts";

test("a marca da sugestão sobrevive à importação, detecta ajustes e preserva o antes", () => {
  const [cliente] = criarDadosExemplo().clientes;
  const fluxo = cliente.fluxos[0];
  fluxo.proposto = null;
  const [s] = sugestoesAutomacao(fluxo, cliente).sugestoes;
  cliente.fluxos[0] = aplicarSugestao(fluxo, s);
  const r = validarCliente(JSON.parse(JSON.stringify(cliente)));
  assert.ok(r.ok);
  const f = r.valor.fluxos[0];
  const dados = f.proposto!.nodes.find(n => n.id === s.noId)!.data;
  const marca = dados.sugestaoAplicada!;
  assert.deepEqual(marca.depois, { tempoMinutos: s.tempoDepois, modo: s.modoDepois });
  const alterada = () => sugestaoFoiAlteradaManualmente(f, s.noId);
  assert.equal(alterada(), false);
  dados.tempoMinutos++;
  assert.equal(alterada(), true);
  dados.tempoMinutos--;
  dados.modo = s.modoDepois === "manual" ? "sistema" : "manual";
  assert.equal(alterada(), true);
  const anterior = desfazerSugestao(f, s.noId).proposto!.nodes.find(n => n.id === s.noId)!.data;
  assert.equal(anterior.tempoMinutos, marca.antes.tempoMinutos);
  assert.equal(anterior.modo, marca.antes.modo);
  assert.equal(anterior.sugestaoAplicada, undefined);
  delete marca.depois;
  assert.equal(alterada(), false);
});

test("importação elimina propriedades estranhas, pais inválidos, ciclos e apenas o depois malformado da sugestão", () => {
  const [c] = criarDadosExemplo().clientes;
  const { nodes, edges } = c.fluxos[0].atual;
  const [a, b, n] = nodes;
  a.type = b.type = "raia";
  a.parentNode = b.id;
  b.parentNode = a.id;
  n.parentNode = "ausente";
  n.data.sugestaoAplicada = {
    id: "s", titulo: "Teste", antes: { tempoMinutos: 1, modo: "manual" }, depois: { tempoMinutos: -2 },
  };
  for (const obj of [n, n.data, edges[0], edges[0].data ??= {}]) Object.assign(obj, { intruso: true });
  const r = validarCliente(JSON.parse(JSON.stringify(c)));
  assert.ok(r.ok);
  const limpo = r.valor.fluxos[0].atual;
  assert.deepEqual(limpo.nodes.slice(0, 3).map(no => no.parentNode), [undefined, undefined, undefined]);
  assert.deepEqual(limpo.nodes[2].data.sugestaoAplicada, {
    id: "s", titulo: "Teste", antes: { tempoMinutos: 1, modo: "manual" },
  });
  for (const obj of [limpo.nodes[2], limpo.nodes[2].data, limpo.edges[0], limpo.edges[0].data ?? {}]) {
    assert.equal(Object.hasOwn(obj, "intruso"), false);
  }
  for (const x of [Infinity, NaN]) {
    n.position.x = x;
    const invalido = validarCliente(c);
    assert.ok(!invalido.ok);
    assert.match(invalido.erros.join(), /position.*finitos/);
  }
});

test("pendência do filho aparece no pai sem duplicar o custo na Visão do cliente", () => {
  const cliente = criarCliente("Depósito");
  const pai = criarFluxo("Expedição");
  const filho = criarFluxo("Separação");
  cliente.fluxos.push(pai, filho);
  const sub = criarElemento("subprocesso", { x: 0, y: 0 }, pai.atual);
  sub.data.fluxoRefId = filho.id;
  pai.atual.nodes.push(sub);
  const etapa = criarElemento("etapa", { x: 0, y: 0 }, filho.atual);
  Object.assign(etapa.data, { tempoMinutos: 30, frequenciaMensal: 2 });
  filho.atual.nodes.push(etapa);
  assert.ok(resumoExecutivo(pai, cliente).pendencias.some(p => p.nome.startsWith("Subprocesso:") && p.quantidade === 1));
  etapa.data.custoHoraManual = 60;
  const resumo = resumoCliente(cliente);
  assert.equal(resumo.somaSemDeduplicar, 120);
  assert.equal(resumo.totalMensal, 60);
  assert.equal(resumo.atividades, 1);
});

test("a exportação remove custoHora legado mesmo sem passar pela validação de entrada", () => {
  const [cliente] = criarDadosExemplo().clientes;
  const [fluxo] = cliente.fluxos;
  const dados = fluxo.atual.nodes[0].data;
  Object.assign(dados, { custoHora: 987654 });
  const pacote = criarPacote(cliente, fluxo.id, { semCustos: true });
  assert.ok(!("custoHora" in pacote.cliente.fluxos[0].atual.nodes[0].data));
  assert.ok("custoHora" in dados);
});

function luminancia(hex: string) {
  const [r, g, b] = [0, 2, 4].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string) {
  const x = luminancia(a), y = luminancia(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

test("contraste AA do selo âmbar e dos textos cinza sobre cartões brancos", () => {
  assert.ok(contraste("78350f", "fffbeb") >= 4.5);
  for (const cor of ["6b7280", "4b5563", "374151"]) assert.ok(contraste(cor, "ffffff") >= 4.5);
});

test("IndexedDB reabre após troca de versão e fechamento, recupera falhas e evita gravações repetidas", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const original = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "indexedDB", original);
    else Reflect.deleteProperty(globalThis, "indexedDB");
  });
  let aberturas = 0, fechamentos = 0, gravacoes = 0, falhas = 1;
  let salvo: Registro | undefined;
  let db: IDBDatabase;
  const abrir = () => {
    aberturas++;
    db = {
      close() { fechamentos++; },
      transaction() {
        let abortada = false;
        const tx = {
          objectStore: () => ({
            get() {
              const req = { result: salvo } as IDBRequest;
              queueMicrotask(() => {
                req.onsuccess?.(new Event("success"));
                if (abortada) tx.onabort?.(new Event("abort"));
                else tx.oncomplete?.(new Event("complete"));
              });
              return req;
            },
            put(valor: Registro) {
              gravacoes++;
              if (falhas > 0) {
                falhas--;
                abortada = true;
              } else {
                salvo = valor;
              }
            },
          }),
        } as unknown as IDBTransaction;
        return tx;
      },
    } as unknown as IDBDatabase;
    const req = { result: db } as IDBOpenDBRequest;
    queueMicrotask(() => req.onsuccess?.(new Event("success")));
    return req;
  };
  Object.defineProperty(globalThis, "indexedDB", {
    configurable: true,
    value: { open() { throw new Error("Banco temporariamente indisponível"); } },
  });
  await assert.rejects(lerRegistro("teste"), /temporariamente indisponível/);
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: { open: abrir } });
  await lerRegistro("teste");
  db!.onversionchange!(new Event("versionchange") as IDBVersionChangeEvent);
  assert.equal(fechamentos, 1);
  await lerRegistro("teste");
  assert.equal(aberturas, 2);
  db!.onclose!(new Event("close"));
  const janela = new EventTarget();
  const itens = new Map<string, string>();
  const armazenamento = {
    getItem: (k: string) => itens.get(k) ?? null,
    setItem: (k: string, v: string) => itens.set(k, v),
    removeItem: (k: string) => itens.delete(k),
  };
  for (const [chave, value] of Object.entries({ window: janela, document: new EventTarget(), localStorage: armazenamento })) {
    const anterior = Object.getOwnPropertyDescriptor(globalThis, chave);
    Object.defineProperty(globalThis, chave, { configurable: true, value });
    t.after(() => {
      if (anterior) Object.defineProperty(globalThis, chave, anterior);
      else Reflect.deleteProperty(globalThis, chave);
    });
  }
  const { useBlueprint } = await import("../src/lib/store.ts");
  const estado = useBlueprint.getState;
  const inicial = estado();
  t.after(() => {
    db.onclose!(new Event("close"));
    useBlueprint.setState(inicial, true);
  });
  useBlueprint.setState({ dados: criarDadosExemplo(), carregamento: "ok" });
  const avancar = async (ms: number) => { t.mock.timers.tick(ms); await setImmediate(); };
  const editar = (nome: string) => estado().definirClientes(cs => cs.map(c => ({ ...c, nome })));
  editar("Primeiro");
  await avancar(400);
  assert.equal(aberturas, 3);
  assert.equal(estado().salvamento, "erro");
  await avancar(1999);
  assert.equal(gravacoes, 1);
  await avancar(1);
  assert.equal(estado().salvamento, "salvo");
  assert.equal(gravacoes, 2);
  editar("Primeiro");
  await avancar(400);
  assert.equal(gravacoes, 2);
  falhas = 4;
  editar("Segundo");
  for (const ms of [400, 2000, 5000, 10000]) await avancar(ms);
  await avancar(30000);
  assert.equal(gravacoes, 6);
  assert.equal(estado().salvamento, "erro");
  editar("Terceiro");
  await avancar(400);
  assert.equal(estado().salvamento, "salvo");
  falhas = 1;
  editar("Quarto");
  await avancar(400);
  editar("Quinto");
  await avancar(400);
  await avancar(2000);
  assert.equal(gravacoes, 9);
  assert.equal(salvo?.clientes[0].nome, "Quinto");
  // O pagehide guarda a edição e tenta gravá-la novamente. Ambas as tentativas falham.
  for (const aoSair of [false, true]) {
    falhas = 2;
    editar("Descartado");
    await avancar(400);
    assert.equal(estado().salvamento, "erro");
    janela.dispatchEvent(new Event("pagehide"));
    await setImmediate();
    const copia = lerPendente() as Registro;
    assert.equal(copia.aba, salvo?.aba);
    const antes = escolherDados(salvo, copia);
    assert.equal(antes.recuperado, true);
    assert.equal(antes.dados.clientes[0].nome, "Descartado");

    const voltar = async () => {
      editar("Quinto");
      if (aoSair) janela.dispatchEvent(new Event("pagehide"));
      else await avancar(400);
      assert.equal(estado().salvamento, "salvo");
    };
    await voltar();
    assert.equal(lerPendente(), undefined);
    const recarga = escolherDados(salvo, lerPendente());
    assert.equal(recarga.recuperado, false);
    assert.equal(recarga.dados.clientes[0].nome, "Quinto");

    const outra = { ...copia, aba: "outra-aba" };
    assert.ok(guardarPendente(outra));
    await voltar();
    assert.deepEqual(lerPendente(), outra);
  }
  assert.equal(gravacoes, 13);
  salvo = { ...salvo!, revisao: estado().revisaoBanco + 1 };
  editar("Conflito");
  await avancar(400);
  assert.equal(estado().salvamento, "outra-aba");
  await avancar(30000);
  assert.equal(gravacoes, 13);
});
