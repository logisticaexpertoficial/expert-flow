"use client";

import { resumoCenario, situacaoCusto } from "@/lib/custos";
import { formatarHoras, formatarNumero } from "@/lib/formato";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import { localizarSituacao, nomeCalculado } from "@/lib/i18n/calculo";
import { useI18n } from "./IdiomaProvider";
import type { Cenario, Cliente } from "@/lib/tipos";
import { custoRecurso } from "@/lib/recursos";
import { ehAtividade } from "@/lib/elementos";
import { INFO_TIPO_ATIVIDADE, tipoAtividadeEfetivo } from "@/lib/tipoAtividade";
import LogoSistema from "./LogoSistema";

/** Tabela de custos de um cenário (relatório): custo por atividade + sistemas à parte. */
export default function TabelaCustos({
  cenario,
  cliente,
}: {
  cenario: Cenario;
  cliente: Cliente;
}) {
  const { t } = useI18n();
  const r = resumoCenario(cenario, cliente);
  const tipos = new Map(cenario.nodes.filter(ehAtividade).map((n) => [n.id, tipoAtividadeEfetivo(n.data).tipo]));
  const local = {
    pessoas: r.etapas.reduce((s, e) => s + e.pessoasMensal, 0),
    uso: r.etapas.reduce((s, e) => s + e.usoMensal, 0),
    horas: r.etapas.reduce((s, e) => s + e.horasMes, 0),
    sistemas: r.sistemasMensal,
  };
  const th = "px-2 py-1.5 font-medium";
  const td = "px-2 py-1";

  return (
    <div className="space-y-3 text-sm">
      <table aria-label={t("custos.porAtividade")} className="w-full border text-xs [&_td]:px-1 [&_th]:px-1">
        <thead className="bg-gray-50 text-left text-gray-600">
          <tr>
            <th scope="col" className={th}>{t("tabela.atividade")}</th>
            <th scope="col" className={th}>{t("tabela.tipo")}</th>
            <th scope="col" className={th}>{t("custos.cargo")}</th>
            <th scope="col" className={`${th} text-right tabular-nums`}>{t("custos.custoH")}</th>
            <th scope="col" className={`${th} text-right tabular-nums`}>Min</th>
            <th scope="col" className={`${th} text-right tabular-nums`}>{t("tabela.vezesMes")}</th>
            <th scope="col" className={`${th} text-right tabular-nums`}>{t("custos.horasMes")}</th>
            <th scope="col" className={`${th} text-right tabular-nums`}>{t("custos.pessoasMes")}</th>
            <th scope="col" className={`${th} text-right tabular-nums`}>{t("custos.usoMes")}</th>
            <th scope="col" className={`${th} text-right tabular-nums`}>{t("tabela.reaisMes")}</th>
          </tr>
        </thead>
        <tbody>
          {r.etapas.map((e) => {
            const sit = localizarSituacao(situacaoCusto(e));
            const ok = sit.estado === "completo";
            const tipo = tipos.get(e.id);
            return (
            <tr key={e.id} className={`border-t break-inside-avoid ${ok ? "" : "bg-amber-50/60"}`} data-situacao={sit.estado}>
              <td className={td}>{nomeCalculado(e.nome)}</td>
              <td className={`${td} text-xs text-gray-600`}>
                {tipo ? INFO_TIPO_ATIVIDADE[tipo].rotulo : "—"}
              </td>
              <td className={td}>
                {e.cargoNome ?? "—"}
                {e.origemCustoHora === "manual" && (
                  <span className="text-gray-500"> ({t("custos.manual")})</span>
                )}
              </td>
              <td className={`${td} text-right tabular-nums`}>{sit.faltando.includes("custo-hora") ? "—" : formatarBRL(e.custoHora)}</td>
              <td className={`${td} text-right tabular-nums`}>
                {sit.faltando.includes("tempo") ? "—" : formatarNumero(e.tempoMinutos)}
              </td>
              <td className={`${td} text-right tabular-nums`}>
                {sit.faltando.includes("frequencia") ? "—" : formatarNumero(e.frequenciaMensal)}
              </td>
              <td className={`${td} text-right tabular-nums`}>
                {sit.faltando.includes("tempo") || sit.faltando.includes("frequencia") ? "—" : formatarHoras(e.horasMes)}
              </td>
              <td className={`${td} text-right tabular-nums`}>
                {ok ? formatarBRL(e.pessoasMensal) : "—"}
              </td>
              <td className={`${td} text-right tabular-nums`}>
                {e.usoMensal ? formatarBRL(e.usoMensal) : "—"}
              </td>
              <td className={`${td} text-right tabular-nums`}>
                {ok ? (
                  formatarBRL(e.mensal)
                ) : (
                  <span className="text-amber-800" title={t("comparativo.incompleto")}>
                    ⚠ {sit.texto}
                  </span>
                )}
              </td>
            </tr>
            );
          })}
          <tr className="border-t font-semibold bg-gray-50">
            <td className={td} colSpan={6}>
              {t("custos.totalLocais")}
              {r.etapasIncompletas.length > 0 && (
                <span className="ml-1 font-normal text-amber-800">
                  ({t("custos.subestimado")}: {r.etapasIncompletas.length} {r.etapasIncompletas.length > 1 ? t("custos.incompletas") : t("custos.incompleta")})
                </span>
              )}
            </td>
            <td className={`${td} text-right tabular-nums`}>{formatarHoras(local.horas)}</td>
            <td className={`${td} text-right tabular-nums`}>{formatarBRL(local.pessoas)}</td>
            <td className={`${td} text-right tabular-nums`}>{formatarBRL(local.uso)}</td>
            <td className={`${td} text-right tabular-nums`}>
              {formatarBRL(local.pessoas + local.uso)}
            </td>
          </tr>
        </tbody>
      </table>

      <table aria-label={t("custos.sistemasUsados")} className="w-full border">
        <thead className="bg-gray-50 text-left text-gray-600">
          <tr>
            <th scope="col" className={th}>
              {t("custos.sistemasCabecalho")}
            </th>
            <th scope="col" className={`${th} text-right tabular-nums`}>{t("tabela.reaisMes")}</th>
            <th scope="col" className={`${th} text-right tabular-nums`}>{t("custos.reaisAno")}</th>
          </tr>
        </thead>
        <tbody>
          {r.sistemasConsolidados.length === 0 && (
            <tr className="border-t">
              <td className={`${td} text-gray-500`} colSpan={3}>
                {t("custos.nenhumSistema")}
              </td>
            </tr>
          )}
          {r.sistemasConsolidados.map((s) => (
            <tr key={s.id} className="border-t break-inside-avoid">
              <td className={td}>
                <span className="inline-flex items-start gap-2">
                  <LogoSistema sistema={s} tamanho={18} />
                  <span className="break-words">{s.nome}</span>
                  {s.custoPorUso ? (
                    <span className="text-gray-500">
                      {" "}
                      (+ {formatarBRL(s.custoPorUso)} {t("custos.porUso")})
                    </span>
                  ) : null}
                </span>
              </td>
              <td className={`${td} text-right tabular-nums`}>
                {formatarBRL(s.custoMensal)}
              </td>
              <td className={`${td} text-right tabular-nums`}>
                {formatarBRL(s.custoMensal * 12)}
              </td>
            </tr>
          ))}
          {r.sistemasConsolidados.length > 0 && (
            <tr className="border-t font-semibold bg-gray-50">
              <td className={td}>{t("custos.totalSistemas")}</td>
              <td className={`${td} text-right tabular-nums`}>
                {formatarBRL(local.sistemas)}
              </td>
              <td className={`${td} text-right tabular-nums`}>
                {formatarBRL(local.sistemas * 12)}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {r.recursosConsolidados.length > 0 && (
        <table aria-label={t("custos.equipamentosFluxo")} className="w-full border" data-testid="tabela-equipamentos">
          <thead className="bg-gray-50 text-left text-gray-600">
            <tr>
              <th scope="col" className={th}>{t("custos.equipamentosCabecalho")}</th>
              <th scope="col" className={`${th} text-right tabular-nums`}>{t("custos.qtd")}</th>
              <th scope="col" className={`${th} text-right tabular-nums`}>{t("custos.horasPrev")}</th>
              <th scope="col" className={`${th} text-right tabular-nums`}>R$/h</th>
              <th scope="col" className={`${th} text-right tabular-nums`}>{t("tabela.reaisMes")}</th>
              <th scope="col" className={`${th} text-right tabular-nums`}>{t("custos.reaisAno")}</th>
            </tr>
          </thead>
          <tbody>
            {r.recursosConsolidados.map((x) => {
              const c = custoRecurso(x);
              const ok = c.estado === "completo";
              return (
                <tr key={x.id} className={`border-t break-inside-avoid ${ok ? "" : "bg-amber-50/60"}`}>
                  <td className={td}>
                    {x.nome}
                    {c.custoHora.origem === "derivado" && c.custoHora.valor !== null && (
                      <span className="text-gray-500"> (R$/h = {formatarBRL(x.custoMensal ?? 0, "mês")} ÷ {formatarNumero(x.horasReferencia ?? 0)} {t("custos.hRef")})</span>
                    )}
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{formatarNumero(c.quantidade)}</td>
                  <td className={`${td} text-right tabular-nums`}>{c.horasPrevistas > 0 ? formatarHoras(c.horasPrevistas) : "—"}</td>
                  <td className={`${td} text-right tabular-nums`}>{c.custoHora.valor === null ? "—" : formatarBRL(c.custoHora.valor)}</td>
                  <td className={`${td} text-right tabular-nums`}>
                    {ok ? formatarBRL(c.mensal) : <span className="whitespace-nowrap text-amber-800">⚠ {c.texto}</span>}
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{ok ? formatarBRL(c.anual) : "—"}</td>
                </tr>
              );
            })}
            <tr className="border-t font-semibold bg-gray-50">
              <td className={td} colSpan={4}>
                {t("custos.totalEquipamentos")}
                {r.recursosIncompletos.length > 0 && (
                  <span className="ml-1 font-normal text-amber-800">({t("custos.subestimado")}: {r.recursosIncompletos.length} {r.recursosIncompletos.length > 1 ? t("custos.incompletos") : t("custos.incompleto")})</span>
                )}
              </td>
              <td className={`${td} text-right tabular-nums`}>{formatarBRL(r.equipamentosMensal)}</td>
              <td className={`${td} text-right tabular-nums`}>{formatarBRL(r.equipamentosAnual)}</td>
            </tr>
          </tbody>
        </table>
      )}
      {r.subprocessos.length > 0 && (
        <section>
          <h3 className="font-semibold">{t("custos.subIncluidos")}</h3>
          <ul>
            {r.subprocessos.map((f) => (
              <li key={f.id}>
                {f.nome}: {formatarBRL(f.totalMensal, "mês")}
                {f.incompletas > 0 && (
                  <span className="text-amber-800">
                    {" "}⚠ {t("custos.subestimado")} ({f.incompletas} {f.incompletas > 1 ? t("comum.atividades") : t("comum.atividade")} {t("custos.comCustoIncompleto")})
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className="text-xs">
            {t("custos.subNota")}
          </p>
        </section>
      )}
      <p className="font-semibold">
        {t("tabela.totalFluxo")}: {formatarBRL(r.totalMensal, "mês")} ·{" "}
        {formatarBRL(r.totalAnual, "ano")}
      </p>
    </div>
  );
}
