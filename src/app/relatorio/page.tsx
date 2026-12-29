"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import EditorMarca from "@/components/EditorMarca";
import RelatorioConsultoria from "@/components/RelatorioConsultoria";
import RelatorioHoras from "@/components/RelatorioHoras";
import { removerCustos } from "@/lib/compartilhar";
import { DESCRICAO_MODELO, ESCOLHA_PADRAO, lerEscolha, mostraTaxasPorCargo, ROTULO_MODELO, SECOES, secoesDoModelo, type EscolhaRelatorio, type ModeloRelatorio, type SecaoRelatorio } from "@/lib/modelosRelatorio";
import { nomeSemRascunho, pendenciasDeEntrega } from "@/lib/prontidaoEntrega";
import { useDialogo } from "@/components/Dialogo";
import { useRegistros } from "@/lib/registros";
import { useBlueprint } from "@/lib/store";
import type { Cliente, Fluxo } from "@/lib/tipos";

export default function PaginaRelatorio() {
  return (
    <Suspense fallback={<main id="conteudo-principal" tabIndex={-1} className="p-8 text-gray-500">Carregando…</main>}>
      <Relatorio />
    </Suspense>
  );
}

function Relatorio() {
  const params = useSearchParams();
  const carregar = useBlueprint((s) => s.carregar);
  const carregamento = useBlueprint((s) => s.carregamento);
  const cliente = useBlueprint((s) => s.dados?.clientes.find((c) => c.id === params.get("cliente")) ?? null);
  const fluxo = cliente?.fluxos.find((f) => f.id === params.get("fluxo")) ?? null;

  useEffect(() => {
    void carregar();
  }, [carregar]);

  if (carregamento === "carregando") return <main id="conteudo-principal" tabIndex={-1} className="p-8 text-gray-500">Carregando…</main>;
  if (!cliente || !fluxo) {
    return (
      <main id="conteudo-principal" tabIndex={-1} className="p-8">
        <h1 className="mb-2 text-lg font-semibold">Relatório indisponível</h1>
        <p className="mb-4">Cliente ou fluxo não encontrado.</p>
        <Link href="/app" className="inline-flex items-center text-blue-600 hover:underline max-sm:min-h-11">
          ← Voltar
        </Link>
      </main>
    );
  }
  return <ConteudoRelatorio cliente={cliente} fluxo={fluxo} />;
}

function ConteudoRelatorio({ cliente, fluxo }: { cliente: Cliente; fluxo: Fluxo }) {
  const atualizarFluxo = useBlueprint((s) => s.atualizarFluxo);
  const salvamento = useBlueprint((s) => s.salvamento);
  const marca = useRegistros((s) => s.marca);
  // O título vira o nome do PDF: identifica fluxo e cliente.
  useEffect(() => {
    const anterior = document.title;
    document.title = [fluxo.nome, cliente.nome.trim()].filter(Boolean).join(" — ");
    return () => { document.title = anterior; };
  }, [fluxo.nome, cliente.nome]);
  const chave = `opsbp:relatorio:v1:${fluxo.id}`;
  const [escolha, setEscolha] = useState<EscolhaRelatorio>(ESCOLHA_PADRAO);
  useEffect(() => {
    try { setEscolha(lerEscolha(JSON.parse(localStorage.getItem(chave) ?? "null"))); } catch { setEscolha(ESCOLHA_PADRAO); }
  }, [chave]);
  const mudar = (e: EscolhaRelatorio) => {
    setEscolha(e);
    try { localStorage.setItem(chave, JSON.stringify(e)); } catch { /* sem armazenamento: vale só nesta aba */ }
  };
  const escolherModelo = (modelo: ModeloRelatorio) => mudar({ modelo, secoes: modelo === "personalizado" ? escolha.secoes : secoesDoModelo(modelo) });
  const alternarSecao = (id: SecaoRelatorio) => mudar({ modelo: "personalizado", secoes: escolha.secoes.includes(id) ? escolha.secoes.filter((x) => x !== id) : [...escolha.secoes, id] });
  // Operacional: dados SEM valores em R$ (cópia; o fluxo original não muda).
  const semCustos = useMemo(() => {
    if (escolha.modelo !== "operacional") return null;
    const c = removerCustos(cliente);
    return { cliente: c, fluxo: c.fluxos.find((f) => f.id === fluxo.id) ?? fluxo };
  }, [escolha.modelo, cliente, fluxo]);
  const { confirmar } = useDialogo();
  const pendencias = useMemo(() => pendenciasDeEntrega(fluxo, cliente), [fluxo, cliente]);
  const imprimir = async () => {
    if (pendencias.length) {
      const lista = pendencias.map((p) => `• ${p.texto}`).join("\n");
      if (!(await confirmar(`O relatório ainda tem pendências:\n\n${lista}\n\nImprimir mesmo assim?`, false))) return;
    }
    // Espera o diálogo sair da página: ele não pode aparecer no PDF.
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  };
  return (
    <div className="min-h-screen bg-gray-100 pb-10 print:bg-white print:pb-0">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-4 px-4 py-4 print:hidden">
        <Link href="/app" className="inline-flex min-h-6 max-sm:min-h-[44px] items-center whitespace-nowrap text-sm text-blue-600 hover:underline">
          ← Voltar ao Expert Flow
        </Link>
        <span className="mr-auto text-xs text-gray-600">
          <span className="max-sm:hidden">Na janela de impressão escolha &quot;Salvar como PDF&quot; (A4, com gráficos de fundo).</span>
          {salvamento === "outra-aba" && <span className="font-semibold text-red-700"> Atenção: dados alterados em outra aba — recarregue.</span>}
        </span>
        <button onClick={() => void imprimir()} className="whitespace-nowrap rounded-md bg-blue-600 px-4 py-2 text-sm text-white shadow">
          Imprimir / Salvar PDF
        </button>
      </div>
      <main id="conteudo-principal" tabIndex={-1}>
      <div data-testid="modelos-relatorio" className="mx-auto mb-4 max-w-4xl rounded-lg border bg-white p-4 text-sm print:hidden">
        <div className="font-semibold text-gray-900">Modelo do relatório</div>
        <div role="radiogroup" aria-label="Modelo do relatório" className="mt-2 flex flex-wrap gap-2">
          {(["estrategico", "tatico", "operacional", "personalizado"] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={escolha.modelo === m} data-testid={`modelo-${m}`} onClick={() => escolherModelo(m)}
              className={`rounded-md border px-3 py-1.5 ${escolha.modelo === m ? "border-blue-600 bg-blue-600 font-medium text-white" : "border-gray-300 bg-white text-gray-800 hover:bg-gray-50"}`}>
              {ROTULO_MODELO[m]}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-gray-600">{DESCRICAO_MODELO[escolha.modelo]}</p>
        {escolha.modelo === "personalizado" && (
          <fieldset className="mt-3 grid gap-1.5 sm:grid-cols-2">
            <legend className="sr-only">Seções do relatório</legend>
            {SECOES.filter((x) => !x.precisaProposto || !!fluxo.proposto).map((x) => (
              <label key={x.id} className="flex items-center gap-2 text-xs text-gray-800">
                <input type="checkbox" checked={escolha.secoes.includes(x.id)} onChange={() => alternarSecao(x.id)} />
                {x.rotulo}
              </label>
            ))}
            <p className="text-micro text-gray-500 sm:col-span-2">Com custo incompleto, &quot;Pontos de atenção&quot; fica no relatório: o total está subestimado e o leitor precisa saber.</p>
          </fieldset>
        )}
      </div>
      {/(?:\bexemplo\b|^modelo\b|^cliente(?: \d+)?$| — Armazém$|^Armazém (?:de referência|— Essenciais)|^PCP — Planejamento|^Devoluções — Logística reversa)/i.test(cliente.nome.replace(/ \(\d+\)$/, "")) && (
        <p className="mx-auto mb-3 max-w-4xl rounded-lg bg-blue-50 p-3 text-sm text-blue-900 print:hidden">Confira o nome do cliente antes de imprimir. “{cliente.nome}” parece ser um nome de exemplo.</p>
      )}
      {pendencias.length > 0 && (
        <section data-testid="pendencias-entrega" aria-label="Antes de entregar ao cliente" className="mx-auto mb-4 max-w-4xl rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 print:hidden">
          <h2 className="font-semibold">Antes de entregar ao cliente</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {pendencias.map((p) => (
              <li key={p.id}>
                {p.texto}
                {p.id === "rascunho" && (
                  <button type="button" className="ml-2 underline" onClick={() => atualizarFluxo(cliente.id, fluxo.id, (f) => ({ ...f, nome: nomeSemRascunho(f.nome) }))}>
                    Tirar do nome
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <EditorMarca />
      {semCustos ? (
        <RelatorioHoras compartilhado={false} cliente={semCustos.cliente} fluxo={semCustos.fluxo} marca={marca} />
      ) : (
      <RelatorioConsultoria
        secoes={secoesDoModelo(escolha.modelo, escolha.secoes)}
        taxasPorCargo={mostraTaxasPorCargo(escolha.modelo)}
        cliente={cliente}
        fluxo={fluxo}
        marca={marca}
        editorPremissas={
          <label className="mt-4 block text-sm print:hidden">
            <span className="mb-1 block text-gray-600">Premissas e observações do consultor (aparecem no relatório)</span>
            <textarea maxLength={10_000}
              value={fluxo.premissas}
              onChange={(e) => atualizarFluxo(cliente.id, fluxo.id, (f) => ({ ...f, premissas: e.target.value }))}
              rows={4}
              className="w-full rounded-md border px-2 py-1"
            />
          </label>
        }
      />
      )}
      </main>
    </div>
  );
}
