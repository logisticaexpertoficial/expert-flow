import SeloExemplo from "./SeloExemplo";
import DesenhoExportavel from "@/components/DesenhoExportavel";
import DetalheDesenho from "@/components/DetalheDesenho";
import DesenhoFluxo from "@/components/DesenhoFluxo";
import IdentidadeConsultor from "@/components/MarcaConsultor";
import ResumoTiposAtividade, { NotaTiposInferidos } from "@/components/ResumoTiposAtividade";
import { useI18n } from "@/components/IdiomaProvider";
import TextoRico from "@/components/TextoRico";
import { ehAtividade } from "@/lib/elementos";
import { formatarDuracao, formatarHoras, formatarNumero } from "@/lib/formato";
import { nomeCalculado } from "@/lib/i18n/calculo";
import { dataLocal } from "@/lib/i18n/formato";
import { marcaPreenchida, type MarcaConsultor } from "@/lib/marca";
import { resumoHoras } from "@/lib/relatorioHoras";
import { pessoasEmTempoIntegral } from "@/lib/apresentacaoEconomia";
import { INFO_TIPO_ATIVIDADE, tipoAtividadeEfetivo } from "@/lib/tipoAtividade";
import type { Cenario, Cliente, Fluxo } from "@/lib/tipos";

const STATUS = { removida: "horas.removida", nova: "horas.nova", alterada: "horas.alterada", igual: "horas.igual" } as const;

function rotulosTipos(cenario: Cenario) {
  return new Map(cenario.nodes.filter(ehAtividade).map(({ id, data }) => {
    const { tipo } = tipoAtividadeEfetivo(data);
    return [id, INFO_TIPO_ATIVIDADE[tipo].rotulo];
  }));
}

/** Visão compartilhável SEM valores em R$ (P2): fluxo, tempos e horas por mês. Nada aqui lê custo. */
export default function RelatorioHoras({ cliente, fluxo, geradoEm, marca, compartilhado = false }: {
  cliente: Cliente;
  fluxo: Fluxo;
  geradoEm?: string;
  marca?: MarcaConsultor | null;
  /** true só em /compartilhar: o consultor em /relatorio não está vendo uma versão compartilhada. */
  compartilhado?: boolean;
}) {
  const { t, idioma } = useI18n();
  const h = resumoHoras(fluxo, cliente);
  const tiposAtual = rotulosTipos(fluxo.atual);
  const tiposProposto = fluxo.proposto ? rotulosTipos(fluxo.proposto) : null;
  const comMarca = marcaPreenchida(marca) ? marca : null;
  const data = dataLocal(geradoEm ? new Date(geradoEm) : new Date(), idioma);
  return (
    <article className="relatorio mx-auto max-w-4xl bg-white p-12 text-slate-900 shadow print:p-0 print:shadow-none max-sm:p-5" data-somente-leitura="sim" data-sem-custos="sim">
      <header className="flex items-center justify-between border-b border-slate-200 pb-4">
        <span data-testid="capa-marca-topo"><IdentidadeConsultor marca={comMarca} /></span>
        <span className="text-xs text-slate-500">{t("relatorio.diagnostico")} · {data}</span>
      </header>
      <h1 className="mt-8 text-3xl font-semibold leading-tight max-sm:text-2xl">{fluxo.nome}</h1>
      {(fluxo.exemplo || cliente.exemplo) && <div className="mt-2"><SeloExemplo /></div>}
      <div className="mt-2 text-slate-600">{t("relatorio.cliente")} <strong className="text-slate-800">{cliente.nome}</strong></div>
      <p data-testid="aviso-sem-custos" className="mt-4 rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-700">
        <TextoRico texto={compartilhado ? t("horas.avisoCompartilhado") : t("horas.avisoRelatorio")} />
      </p>

      <section data-testid="horas-resumo" className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border p-4"><div className="text-xs uppercase tracking-wider text-slate-500">{t("horas.atual")}</div><div className="mt-1 text-2xl font-semibold tabular-nums">{formatarHoras(h.horasAtual)}</div></div>
        {h.horasProposto !== null && <div className="rounded-lg border p-4"><div className="text-xs uppercase tracking-wider text-slate-500">{t("horas.proposto")}</div><div className="mt-1 text-2xl font-semibold tabular-nums">{formatarHoras(h.horasProposto)}</div></div>}
        {h.horasLiberadasMes !== null && (
          <div className="rounded-lg border border-emerald-200 bg-economia-fundo p-4">
            <div className="text-xs uppercase tracking-wider text-economia-escuro">{h.horasLiberadasMes >= 0 ? t("horas.liberadas") : t("horas.adicionais")}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{formatarHoras(Math.abs(h.horasLiberadasMes))}</div>
            {h.ftes !== null && h.horasLiberadasMes > 0 && <div className="text-xs text-emerald-900">{t("relatorio.tempoIntegral", { pessoas: pessoasEmTempoIntegral(h.ftes) })}</div>}
          </div>
        )}
      </section>
      <div className="mt-4 rounded-md border p-3">
        <ResumoTiposAtividade atual={fluxo.atual} proposto={fluxo.proposto} mostrarSugestoes={false} />
      </div>

      <h2 className="mt-10 text-lg font-semibold">{fluxo.proposto ? t("relatorio.fluxoAtual") : t("relatorio.fluxo")}</h2>
      <div className="mt-3"><DesenhoExportavel nome={fluxo.nome} cenario="atual"><DesenhoFluxo cenario={fluxo.atual} cliente={cliente} semCustos /></DesenhoExportavel><DetalheDesenho cenario={fluxo.atual} cliente={cliente} semCustos /></div>
      {fluxo.proposto && (
        <>
          <h2 className="mt-10 text-lg font-semibold">{t("relatorio.fluxoProposto")}</h2>
          <div className="mt-3"><DesenhoExportavel nome={fluxo.nome} cenario="proposto"><DesenhoFluxo cenario={fluxo.proposto} cliente={cliente} semCustos /></DesenhoExportavel><DetalheDesenho cenario={fluxo.proposto} cliente={cliente} semCustos /></div>
        </>
      )}

      <h2 className="mt-10 text-lg font-semibold">{t("horas.titulo")}</h2>
      <div className="mt-3 overflow-x-auto">
        <table aria-label={t("horas.tabela")} data-testid="tabela-horas" className="w-full text-left text-sm">
          <thead><tr className="border-b text-xs uppercase tracking-wider text-slate-500">
            <th scope="col" className="py-2 pr-3">{t("tabela.atividade")}</th>
            <th scope="col" className="pr-3">{t("tabela.tipo")}</th>
            <th scope="col" className="pr-3">{t("previaFluxo.tempo")}</th>
            <th scope="col" className="pr-3 text-right">{t("tabela.vezesMes")}</th>
            <th scope="col" className="pr-3 text-right">{t("custos.horasMes")}</th>
            {h.horasProposto !== null && <th scope="col" className="pr-3 text-right">{t("comum.proposto")}</th>}
            {h.horasProposto !== null && <th scope="col">{t("comparativo.situacao")}</th>}
          </tr></thead>
          <tbody>
            {h.atividades.map((a) => {
              const tipoAtual = tiposAtual.get(a.id);
              const tipoProposto = tiposProposto?.get(a.id);
              return (
                <tr key={a.id} className="border-b align-baseline">
                  <td className="py-2 pr-3 text-sm">{nomeCalculado(a.nome, idioma)}{a.mudancas.length > 0 && <div className="text-xs text-slate-500">{a.mudancas.join(" · ")}</div>}</td>
                  <td className="pr-3 text-xs text-slate-600">
                    {tipoAtual ?? tipoProposto ?? "—"}
                    {tipoAtual && tipoProposto && tipoAtual !== tipoProposto && (
                      <span className="block">{t("comum.proposto")} · {tipoProposto}</span>
                    )}
                  </td>
                  <td className="pr-3 text-xs tabular-nums">{formatarDuracao(a.tempoMinutos)}</td>
                  <td className="pr-3 text-right text-xs tabular-nums">{formatarNumero(a.frequenciaMensal)}</td>
                  <td className="pr-3 text-right text-xs tabular-nums">{formatarHoras(a.horasMes)}</td>
                  {h.horasProposto !== null && <td className="pr-3 text-right text-xs tabular-nums">{a.horasMesProposto === null ? "—" : formatarHoras(a.horasMesProposto)}</td>}
                  {h.horasProposto !== null && <td>{a.status ? t(STATUS[a.status]) : ""}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {fluxo.premissas.trim() && (<><h2 className="mt-10 text-lg font-semibold">{t("horas.premissas")}</h2><p className="premissas-relatorio mt-2 whitespace-pre-wrap text-sm text-slate-700">{fluxo.premissas}</p></>)}
      {comMarca && (
        <div data-testid="capa-marca" className="mt-8 border-t border-slate-200 pt-4 text-sm text-slate-600">
          <span className="text-xs uppercase tracking-wider text-slate-500">{t("relatorio.preparadoPor")} </span>
          {[comMarca.nome, comMarca.empresa, comMarca.contato].filter(Boolean).join(" · ")}
        </div>
      )}
      <footer className="rodape-relatorio mt-10 border-t pt-3 text-xs text-slate-500">
        <NotaTiposInferidos atual={fluxo.atual} proposto={fluxo.proposto} />
        {t("horas.feitoCom")} · {compartilhado ? t("horas.rodapeCompartilhado") : t("horas.rodapeRelatorio")}
      </footer>
    </article>
  );
}
