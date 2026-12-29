"use client";

import { Compartilhado as ContextoCompartilhado } from "@/components/VisorDesenho";
// Visão compartilhada SOMENTE LEITURA (F2). Não importa store, storage nem IndexedDB:
// o pacote vem do fragmento da URL (#p=...) ou de um arquivo .obp e vive só na memória da aba.

import { arquivoExcedeLimite } from "@/lib/limitesEntrada";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/components/IdiomaProvider";
import RelatorioConsultoria from "@/components/RelatorioConsultoria";
import RelatorioHoras from "@/components/RelatorioHoras";
import SeletorIdioma from "@/components/SeletorIdioma";
import TextoRico from "@/components/TextoRico";
import { codigoDoHash, decodificarPacote, lerPacoteTexto, type Compartilhado } from "@/lib/compartilhar";
import { dataLocal } from "@/lib/i18n/formato";
import { t as tr } from "@/lib/i18n";

type Estado = { tipo: "carregando" } | { tipo: "vazio" } | { tipo: "erro"; erros: string[] } | { tipo: "ok"; valor: Compartilhado; origem: "arquivo" | "link" };

export default function PaginaCompartilhar() {
  const { t, idioma } = useI18n();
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
    if (arquivoExcedeLimite(f)) { setEstado({ tipo: "erro", erros: [tr("erro.tamanho")] }); return; }
    const r = lerPacoteTexto(await f.text());
    // Arquivo aberto: limpa o hash para o link antigo não "voltar" num recarregar.
    if (r.ok) history.replaceState(null, "", window.location.pathname);
    setEstado(r.ok ? { tipo: "ok", origem: "arquivo", valor: r.valor } : { tipo: "erro", erros: r.erros });
  }

  const seletor = (
    <input ref={arquivo} type="file" accept=".obp,.json,application/json" className="hidden" aria-label={t("compartilhar.arquivo")} onChange={(e) => void abrirArquivo(e.target.files?.[0])} />
  );

  if (estado.tipo === "carregando") return <main id="conteudo-principal" tabIndex={-1} className="p-8 text-gray-500">{t("compartilhar.abrindo")}</main>;

  if (estado.tipo !== "ok") {
    return (
      <main id="conteudo-principal" tabIndex={-1} className="flex min-h-screen items-center justify-center bg-gray-100 p-6">
        <div className="max-w-md rounded-lg bg-white p-8 text-center shadow">
          <div className="mb-4 flex justify-center"><SeletorIdioma /></div>
          <div className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">Expert Flow</div>
          <h1 className="mt-3 text-xl font-semibold">{estado.tipo === "erro" ? t("compartilhar.naoAbriu") : t("compartilhar.titulo")}</h1>
          {estado.tipo === "erro" ? (
            <ul className="mt-3 text-sm text-red-700" data-testid="erro-compartilhamento">
              {estado.erros.slice(0, 3).map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-600"><TextoRico texto={t("compartilhar.explica")} /></p>
          )}
          <p className="mt-2 text-sm text-slate-700">{t("compartilhar.reenviar")}</p>
          <button onClick={() => arquivo.current?.click()} className="mt-6 rounded-md bg-blue-600 px-4 py-2 text-sm text-white shadow">
            {t("compartilhar.abrirObp")}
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
          {t("compartilhar.somenteLeitura")}
        </span>
        <span className="mr-auto text-xs text-gray-600">
          {t("compartilhar.em", { data: dataLocal(new Date(pacote.geradoEm), idioma) })}
        </span>
        <SeletorIdioma />
        <button onClick={() => arquivo.current?.click()} className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700">
          {t("compartilhar.abrirOutro")}
        </button>
        <button onClick={() => window.print()} className="rounded-md bg-blue-600 px-4 py-2 text-sm text-white shadow">
          {t("relatorio.imprimir")}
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
