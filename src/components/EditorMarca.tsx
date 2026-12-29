"use client";

import { useEffect, useRef, useState } from "react";
import { LOGO_LE_SRC } from "./MarcaLE";
import { prepararLogo } from "@/lib/logo";
import { lerMarca, marcaPreenchida, type MarcaConsultor } from "@/lib/marca";
import { useRegistros } from "@/lib/registros";
import { useI18n } from "./IdiomaProvider";

/** Marca do consultor (capa do PDF e link compartilhado). Fica fora da impressão. */
export default function EditorMarca() {
  const { t } = useI18n();
  const marca = useRegistros((s) => s.marca);
  const lido = useRegistros((s) => s.lido);
  const carregar = useRegistros((s) => s.carregar);
  const salvarMarca = useRegistros((s) => s.salvarMarca);
  const [rascunho, setRascunho] = useState<MarcaConsultor>(marca);
  const [estado, setEstado] = useState<"" | "salvo" | "erro">("");
  const [erroLogo, setErroLogo] = useState<string | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);

  useEffect(() => { void carregar(); }, [carregar]);
  useEffect(() => { setRascunho(marca); }, [marca]);

  const mudou = JSON.stringify(lerMarca(rascunho)) !== JSON.stringify(marca);
  const salvar = async () => setEstado((await salvarMarca(rascunho)) ? "salvo" : "erro");
  const campo = (k: "nome" | "empresa" | "contato", rotulo: string, dica: string) => (
    <label className="block text-sm">
      <span className="mb-1 block text-gray-600">{rotulo}</span>
      <input autoComplete="off" value={rascunho[k]} maxLength={120} placeholder={dica} onChange={(e) => { setEstado(""); setRascunho({ ...rascunho, [k]: e.target.value }); }} className="w-full rounded-md border px-2 py-1" />
    </label>
  );

  return (
    <details data-testid="editor-marca" className="mx-auto mb-4 max-w-4xl rounded-lg border bg-white px-4 py-3 text-sm print:hidden">
      <summary className="cursor-pointer select-none font-medium text-gray-700">
        {t("editorMarca.titulo")} {lido && marcaPreenchida(marca) ? <span className="ml-1 text-xs font-normal text-economia">· {t("editorMarca.ativa")}</span> : <span className="ml-1 text-xs font-normal text-gray-500">· {t("comum.opcional")}</span>}
      </summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {campo("nome", t("editorMarca.nome"), "Ana Souza")}
        {campo("empresa", t("editorMarca.empresa"), "Souza Consultoria")}
        {campo("contato", t("editorMarca.contato"), "ana@exemplo.com.br")}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {rascunho.logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={rascunho.logo} alt={t("editorMarca.logoAlt")} className="h-10 w-auto rounded-md border object-contain p-1" />
        )}
        <button type="button" onClick={() => arquivo.current?.click()} className="rounded-md border px-3 py-1.5 text-gray-700 hover:bg-gray-50">
          {rascunho.logo ? t("editorMarca.trocar") : t("editorMarca.enviar")}
        </button>
        <button type="button" className="rounded-md border px-3 py-1.5 text-gray-700" onClick={async () => {
          try {
            const resposta = await fetch(LOGO_LE_SRC);
            if (!resposta.ok) throw new Error("logo");
            const r = await prepararLogo(new File([await resposta.blob()], "marca.png", { type: "image/png" }));
            if (!r.ok) { setErroLogo(r.erro); return; }
            setErroLogo(null); setEstado(""); setRascunho((m) => ({ ...m, logo: r.dataUrl }));
          } catch { setErroLogo(t("editorMarca.falhaPredefinicao")); }
        }}>{t("editorMarca.usarLE")}</button>
        {rascunho.logo && (
          <button type="button" onClick={() => { setEstado(""); setRascunho({ ...rascunho, logo: null }); }} className="text-xs text-gray-500 hover:text-red-600">
            {t("editorMarca.remover")}
          </button>
        )}
        <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" aria-label={t("editorMarca.arquivo")} className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            const r = await prepararLogo(f);
            if (r.ok) { setErroLogo(null); setEstado(""); setRascunho((m) => ({ ...m, logo: r.dataUrl })); } else setErroLogo(r.erro);
          }} />
        <span className="ml-auto flex items-center gap-3">
          {estado === "salvo" && !mudou && <span role="status" className="text-xs text-economia">{t("editorMarca.salva")}</span>}
          {estado === "erro" && <span role="alert" className="text-xs text-red-700">{t("editorMarca.falhaSalvar")}</span>}
          <button type="button" disabled={!mudou} onClick={salvar} className="rounded-md bg-blue-600 px-3 py-1.5 text-white disabled:opacity-40">
            {t("editorMarca.salvar")}
          </button>
        </span>
      </div>
      {erroLogo && <p role="alert" className="mt-2 text-xs text-red-700">{erroLogo}</p>}
      <p className="mt-2 text-xs text-gray-500">{t("editorMarca.nota")}</p>
    </details>
  );
}
