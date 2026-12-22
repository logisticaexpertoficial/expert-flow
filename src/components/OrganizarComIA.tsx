"use client";

import { useEffect, useRef, useState } from "react";
import { HelpCircle, Sparkles } from "lucide-react";
import { foco } from "@/lib/foco";
import { plural } from "@/lib/formato";
import { ErroIA, organizarTexto } from "@/lib/ia/cliente";
import { chaveDaIA, useIA } from "@/lib/ia/estado";
import { LIMITE_ENVIO, prepararEnvio, type Envio } from "@/lib/ia/privacidade";
import type { Organizado } from "@/lib/ia/organizar";
import type { Cadastro } from "@/lib/rascunhoLeitura";

const discreto = `rounded-md text-xs text-gray-600 underline underline-offset-2 hover:text-gray-900 ${foco}`;
const secundario = `rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-800 hover:bg-gray-50 disabled:opacity-50 ${foco}`;
const primario = `inline-flex items-center gap-1.5 rounded-md bg-violet-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-800 disabled:opacity-50 ${foco}`;

/**
 * IA opcional do Rascunho. Só troca o texto do campo: a prévia, a revisão e o desenho continuam os mesmos.
 * Nada sai do navegador sem a pessoa conectar a própria conta, ver o texto e confirmar cada envio.
 */
export default function OrganizarComIA({ texto, cadastro, onTexto }: { texto: string; cadastro: Cadastro; onTexto: (t: string) => void }) {
  const { conectada, erro, atualizar, conectar, desconectar } = useIA();
  const [lembrar, setLembrar] = useState(false);
  const [envio, setEnvio] = useState<Envio | null>(null);
  const [trabalhando, setTrabalhando] = useState(false);
  const [falha, setFalha] = useState<string | null>(null);
  const [resultado, setResultado] = useState<(Organizado & { original: string }) | null>(null);
  const pedido = useRef<AbortController | null>(null);

  useEffect(() => { atualizar(); }, [atualizar]);
  useEffect(() => () => pedido.current?.abort(), []);
  // Texto apagado ou trocado por outro: as perguntas do anterior não valem mais.
  useEffect(() => { if (!texto.trim()) setResultado(null); }, [texto]);

  const enviar = async (preparado: Envio) => {
    const chave = chaveDaIA();
    if (!chave) { desconectar("A conexão com a IA terminou. Conecte de novo."); setEnvio(null); return; }
    const controle = new AbortController();
    pedido.current = controle;
    setTrabalhando(true);
    setFalha(null);
    try {
      const r = await organizarTexto({ chave, enviado: preparado.texto, cadastro, cancelar: controle.signal });
      if (controle.signal.aborted) return;
      setResultado({ ...r, original: texto });
      setEnvio(null);
      onTexto(r.texto);
    } catch (e) {
      if (controle.signal.aborted) return;
      const mensagem = e instanceof ErroIA ? e.message : "Algo deu errado. Seu texto não mudou; tente de novo.";
      if (e instanceof ErroIA && e.desconectar) { desconectar(mensagem); setEnvio(null); } else setFalha(mensagem);
    } finally {
      if (pedido.current === controle) setTrabalhando(false);
    }
  };
  const cancelar = () => { pedido.current?.abort(); setTrabalhando(false); setEnvio(null); setFalha(null); };

  const mensagem = falha ?? erro;
  const longo = texto.length > LIMITE_ENVIO;
  return (
    <section aria-label="Ajuda da IA" data-testid="ia-rascunho" className="space-y-2 rounded-md bg-violet-50 p-3 text-sm text-gray-800 ring-1 ring-violet-200">
      {mensagem && <p role="alert" className="text-xs font-medium text-red-700">{mensagem}</p>}
      {!conectada ? (
        <>
          <p className="text-xs text-gray-700">Texto bagunçado? A IA separa os passos e aponta o que falta. Usa a sua conta do OpenRouter, que cobra pelo uso.</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <button type="button" onClick={() => void conectar(texto, lembrar)} className={primario}><Sparkles size={14} aria-hidden="true" /> Conectar IA</button>
            <label className="flex items-center gap-1.5 text-xs text-gray-700">
              <input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} /> Lembrar neste computador
            </label>
          </div>
        </>
      ) : envio ? (
        <>
          <p className="font-medium">Isto será enviado ao OpenRouter</p>
          <pre data-testid="ia-envio" tabIndex={0} className={`max-h-32 overflow-auto whitespace-pre-wrap break-words rounded-md border bg-white p-2 font-sans text-xs ${foco}`}>{envio.texto}</pre>
          <p className="text-xs text-gray-700">
            {envio.ocultados > 0 && `${plural(envio.ocultados, "dado foi ocultado", "dados foram ocultados")} (valores em R$, contatos ou documentos). `}
            Vão junto os nomes dos cargos e sistemas cadastrados. Nomes de clientes e pessoas não são retirados: revise antes.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={trabalhando} onClick={() => void enviar(envio)} className={primario}>{trabalhando ? "Organizando…" : "Enviar"}</button>
            <button type="button" onClick={cancelar} className={secundario}>Cancelar</button>
            <span role="status" className="sr-only">{trabalhando ? "Organizando o texto" : ""}</span>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <button type="button" disabled={!texto.trim() || longo} onClick={() => { setFalha(null); setEnvio(prepararEnvio(texto)); }} className={primario}>
            <Sparkles size={14} aria-hidden="true" /> Organizar com IA
          </button>
          {resultado && <button type="button" onClick={() => { onTexto(resultado.original); setResultado(null); }} className={discreto}>Voltar ao meu texto</button>}
          <button type="button" onClick={() => desconectar()} className={`${discreto} ml-auto`}>Desconectar</button>
          {longo && <p className="basis-full text-xs text-amber-800">A IA aceita até {LIMITE_ENVIO.toLocaleString("pt-BR")} caracteres por vez.</p>}
        </div>
      )}
      {resultado && !envio && (
        <div role="status" data-testid="ia-resultado" className="border-t border-violet-200 pt-2 text-xs">
          <p>Texto organizado. Confira os passos antes de gerar.{resultado.removidos > 0 && ` ${plural(resultado.removidos, "informação foi descartada", "informações foram descartadas")} por não estar no seu texto.`}</p>
          {resultado.perguntas.length > 0 && (
            <>
              <p className="mt-2 font-medium">Para completar</p>
              <ul className="mt-1 space-y-1">
                {resultado.perguntas.map((q) => <li key={q} className="flex gap-1.5"><HelpCircle size={13} aria-hidden="true" className="mt-0.5 shrink-0 text-violet-700" />{q}</li>)}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}
