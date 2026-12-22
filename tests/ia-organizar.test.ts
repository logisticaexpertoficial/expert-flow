import { test } from "node:test";
import assert from "node:assert/strict";
import { ESQUEMA_RESPOSTA, lerResposta, montarTexto, type AcaoIA, type RespostaIA } from "../src/lib/ia/organizar.ts";
import { prepararEnvio } from "../src/lib/ia/privacidade.ts";
import { lerRascunho, rascunhoParaCenario } from "../src/lib/rascunho.ts";

const cadastro = { cargos: [{ id: "c1", nome: "Conferente", custoHora: 30 }], sistemas: [{ id: "s1", nome: "WMS", logo: null, custoMensal: 0, custoPorUso: null }] };
const acao = (texto: string, extra: Partial<AcaoIA> = {}): AcaoIA => ({ texto, responsavel: null, tempo: null, volume: null, voltaAoPasso: null, ...extra });
const passo = (texto: string, extra: Partial<AcaoIA> = {}) => ({ tipo: "acao" as const, acao: acao(texto, extra) });
const resposta = (passos: RespostaIA["passos"], perguntas: string[] = []): RespostaIA => ({ titulo: "Expedição", passos, perguntas });

const RELATO = `oi! então, o conferente separa o pedido no WMS, leva uns 15 minutos, são 200 por dia mais ou menos.
aí confere tudo, meia hora. se tiver divergência o pessoal do estoque recontar e volta pra conferência. senão carrega o caminhão (umas 2 horas)`;

test("resposta boa vira rascunho que o leitor do app entende por inteiro", () => {
  const r = montarTexto(resposta([
    passo("Separar pedido no WMS", { responsavel: "conferente", tempo: { valor: 15, unidade: "min", trecho: "leva uns 15 minutos" }, volume: { valor: 200, unidade: "dia", trecho: "200 por dia" } }),
    passo("Conferir pedido", { tempo: { valor: 30, unidade: "min", trecho: "meia hora" } }),
    { tipo: "decisao", pergunta: "Há divergência?", sim: [acao("Recontar itens", { responsavel: "estoque", voltaAoPasso: 2 })], nao: [acao("Carregar caminhão", { tempo: { valor: 2, unidade: "h", trecho: "umas 2 horas" } })] },
  ]), RELATO, cadastro);
  assert.equal(r.removidos, 0);
  const lido = lerRascunho(r.texto, cadastro);
  assert.equal(lido.titulo, "Expedição");
  const [separar, conferir, decisao] = lido.itens;
  assert.ok(separar.tipo === "passo" && conferir.tipo === "passo" && decisao.tipo === "decisao", r.texto);
  assert.deepEqual([separar.passo.cargoId, separar.passo.tempoMinutos, separar.passo.frequenciaMensal, separar.passo.sistemaIds], ["c1", 15, 4000, ["s1"]]);
  assert.equal(conferir.passo.tempoMinutos, 30);
  assert.equal(decisao.pergunta, "Há divergência?");
  assert.equal(decisao.sim[0].voltaPara, 2);
  assert.equal(decisao.nao[0].tempoMinutos, 120);
  assert.equal(rascunhoParaCenario(lido, cadastro).edges.filter((e) => e.data?.tipo === "retorno").length, 1);
});

test("número inventado, trocado ou com trecho falso não entra e vira pergunta", () => {
  const r = montarTexto(resposta([
    passo("Separar pedido", { tempo: { valor: 25, unidade: "min", trecho: "leva uns 15 minutos" } }),
    passo("Conferir pedido", { tempo: { valor: 45, unidade: "min", trecho: "uns 45 minutos" }, volume: { valor: 200, unidade: "mes", trecho: "200 por dia" } }),
    passo("Esperar 10 min no pátio", { responsavel: "Diretor financeiro" }),
  ]), RELATO, cadastro);
  assert.equal(r.removidos, 4);
  assert.doesNotMatch(r.texto, /25|45|200|10|Diretor/);
  assert.ok(r.perguntas.some((q) => /Quanto tempo leva "Separar pedido"/.test(q)));
  assert.ok(r.perguntas.some((q) => /Quem faz/.test(q)));
  const passos = lerRascunho(r.texto, cadastro).itens;
  assert.ok(passos.every((i) => i.tipo === "passo" && i.passo.tempoMinutos === null && i.passo.frequenciaMensal === null));
});

test("vários passos em cada ramo e volta para passo inexistente", () => {
  const r = montarTexto(resposta([
    passo("Receber carga"),
    { tipo: "decisao", pergunta: "Tem avaria", sim: [acao("Fotografar avaria"), acao("Avisar comprador", { voltaAoPasso: 9 })], nao: [acao("Etiquetar"), acao("Armazenar")] },
    passo("Encerrar recebimento"),
  ]), "recebe a carga, vê avaria", cadastro);
  const d = lerRascunho(r.texto, cadastro).itens;
  assert.equal(d.length, 3, r.texto);
  assert.ok(d[1].tipo === "decisao");
  assert.deepEqual([d[1].sim.map((p) => p.texto), d[1].nao.map((p) => p.texto)], [["Fotografar avaria", "Avisar comprador"], ["Etiquetar", "Armazenar"]]);
  assert.doesNotMatch(r.texto, /passo 9/);
});

test("lerResposta recusa o que não é o formato e ignora partes ruins", () => {
  for (const t of ["", "não consegui", "[]", "{}", '{"passos":[]}', '{"passos":[{"tipo":"outro"}]}', '{"passos":"x"}']) assert.equal(lerResposta(t), null, t);
  const r = lerResposta('```json\n{"titulo":5,"passos":[null,{"tipo":"acao","acao":{"texto":"A\\n\\nB","tempo":{"valor":-3,"unidade":"min"},"voltaAoPasso":1.5}}],"perguntas":["ok",7]}\n```');
  assert.deepEqual(r, { titulo: "", passos: [{ tipo: "acao", acao: acao("A B") }], perguntas: ["ok"] });
});

test("esquema estrito: todo objeto exige todos os campos e recusa extras", () => {
  const visitar = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(visitar);
    if (typeof v !== "object" || v === null) return;
    const o = v as Record<string, unknown>;
    if (o.type === "object") {
      assert.equal(o.additionalProperties, false);
      assert.deepEqual([...(o.required as string[])].sort(), Object.keys(o.properties as object).sort());
    }
    Object.values(o).forEach(visitar);
  };
  visitar(ESQUEMA_RESPOSTA);
});

test("privacidade: valores, contatos e documentos saem; tempos e volumes ficam", () => {
  const e = prepararEnvio("Custa R$ 1.200,50 ou 3 mil reais. Fale com ana@empresa.com.br, (11) 98765-4321, CNPJ 12.345.678/0001-90, CPF 123.456.789-00. São 1.000 por mês, 15 min.");
  assert.equal(e.ocultados, 6);
  assert.doesNotMatch(e.texto, /1\.200|3 mil|@|98765|12\.345|123\.456/);
  assert.match(e.texto, /1\.000 por mês, 15 min/);
  assert.equal(prepararEnvio("Conferir 2024-2025 itens").ocultados, 0);
});
