"use client";

import { Compartilhado as ContextoCompartilhado } from "@/components/VisorDesenho";
// Visão compartilhada SOMENTE LEITURA (F2). Não importa store, storage nem IndexedDB:
// o pacote vem do fragmento da URL (#p=...) ou de um arquivo .obp e vive só na memória da aba.

import { arquivoExcedeLimite, ERRO_TAMANHO } from "@/lib/limitesEntrada";

import { useEffect, useRef, useState } from "react";
import RelatorioConsultoria from "@/components/RelatorioConsultoria";
import RelatorioHoras from "@/components/RelatorioHoras";
import { codigoDoHash, decodificarPacote, lerPacoteTexto, type Compartilhado } from "@/lib/compartilhar";
import { formatarData } from "@/lib/formato";

type Estado = { tipo: "carregando" } | { tipo: "vazio" } | { tipo: "erro"; erros: string[] } | { tipo: "ok"; valor: Compartilhado; origem: "arquivo" | "link" };

export default function PaginaCompartilhar() {
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const arquivo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let leitura = 0;
    const ler = async () => {
      const atual = ++leitura;
      const codigo = codigoDoHash(window.location.hash);
      if (!codigo) {
        setEstado(anterior => anterior.tipo === "ok" && anterior.origem === "arquivo" ? anterior : { tipo: "vazio" });
        return;
      }
      const r = await decodificarPacote(codigo);
      if (atual === leitura) setEstado(r.ok ? { tipo: "ok", origem: "link", valor: r.valor } : { tipo: "erro", erros: r.erros });
    };
    void ler();
    window.addEventListener("hashchange", ler);
    return () => {
      leitura++;
      window.removeEventListener("hashchange", ler);
    };
  }, []);

  useEffect(() => {
    if (estado.tipo !== "ok") return;
    const { fluxo, cliente } = estado.valor;
    const titulo = cliente.nome.trim() ? `${fluxo.nome} — ${cliente.nome.trim()} | Expert Flow` : `${fluxo.nome} — Expert Flow`;
    // O Next pode reinserir o <title> padrão do layout depois deste efeito: reaplica quando o <head> mudar.
    const aplicar = () => { if (document.title !== titulo) document.title = titulo; };
    aplicar();
    const observador = new MutationObserver(aplicar);
    observador.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => observador.disconnect();
  }, [estado]);

  async function abrirArquivo(f: File | undefined) {
    if (!f) return;
    if (arquivoExcedeLimite(f)) { setEstado({ tipo: "erro", erros: [ERRO_TAMANHO] }); return; }
    const r = lerPacoteTexto(await f.text());
    // Arquivo aberto: limpa o hash para o link antigo não "voltar" num recarregar.
    if (r.ok) history.replaceState(null, "", window.location.pathname);
    setEstado(r.ok ? { tipo: "ok", origem: "arquivo", valor: r.valor } : { tipo: "erro", erros: r.erros });
  }

  const seletor = (
    <input ref={arquivo} type="file" accept=".obp,.json,application/json" className="hidden" aria-label="Arquivo de compartilhamento" onChange={(e) => void abrirArquivo(e.target.files?.[0])} />
  );

  if (estado.tipo === "carregando") return <main id="conteudo-principal" tabIndex={-1} className="p-8 text-gray-500">Abrindo compartilhamento…</main>;

  if (estado.tipo !== "ok") {
    return (
      <main id="conteudo-principal" tabIndex={-1} className="flex min-h-screen items-center justify-center bg-gray-100 p-6">
        <div className="max-w-md rounded-lg bg-white p-8 text-center shadow">
          <div className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">Expert Flow</div>
          <h1 className="mt-3 text-xl font-semibold">{estado.tipo === "erro" ? "Não foi possível abrir" : "Visão compartilhada"}</h1>
          {estado.tipo === "erro" ? (
            <ul className="mt-3 text-sm text-red-700" data-testid="erro-compartilhamento">
              {estado.erros.slice(0, 3).map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-600">Abra o link recebido do consultor ou o arquivo <strong>.obp</strong> para ver o fluxo Atual × Proposto com custos em R$ ou só em horas, conforme o modo escolhido. Nada é salvo neste navegador.</p>
          )}
          <p className="mt-2 text-sm text-slate-700">Peça ao consultor para reenviar.</p>
          <button onClick={() => arquivo.current?.click()} className="mt-6 rounded-md bg-blue-600 px-4 py-2 text-sm text-white shadow">
            Abrir arquivo .obp
          </button>
          {seletor}
        </div>
      </main>
    );
  }

  const { pacote, cliente, fluxo } = estado.valor;
  return (
    <div className="min-h-screen bg-gray-100 pb-10 print:bg-white print:pb-0">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 px-4 py-4 print:hidden">
        <span data-testid="selo-somente-leitura" className="rounded-full bg-slate-800 px-3 py-1 text-xs font-medium text-white">
          Somente leitura
        </span>
        <span className="mr-auto text-xs text-gray-600">
          Compartilhado em {formatarData(new Date(pacote.geradoEm))} · nada é salvo neste navegador
        </span>
        <button onClick={() => arquivo.current?.click()} className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700">
          Abrir outro arquivo
        </button>
        <button onClick={() => window.print()} className="rounded-md bg-blue-600 px-4 py-2 text-sm text-white shadow">
          Imprimir / Salvar PDF
        </button>
        {seletor}
      </div>
      <main id="conteudo-principal" tabIndex={-1}>
      <ContextoCompartilhado.Provider value>
      {pacote.semCustos ? (
        <RelatorioHoras compartilhado cliente={cliente} fluxo={fluxo} geradoEm={pacote.geradoEm} marca={pacote.consultor ?? null} />
      ) : (
        <RelatorioConsultoria cliente={cliente} fluxo={fluxo} somenteLeitura geradoEm={pacote.geradoEm} marca={pacote.consultor ?? null} />
      )}
      </ContextoCompartilhado.Provider>
      </main>
    </div>
  );
}
