import { useId } from "react";
import { contarIncompletas, custoEtapa, resumoCenario, situacaoCusto } from "@/lib/custos";
import { larguraCargo, layoutDesenho, linhasCargo, PASSO_TITULO, RECUO_TITULO } from "@/lib/desenho";
import { COR_HANDOFF } from "@/lib/handoffs";
import { formatarDuracao } from "@/lib/formato";
import { brl as formatarBRL } from "@/lib/i18n/formato";
import LogoSistema from "./LogoSistema";
import { resumirLogos } from "@/lib/logos-sistemas";
import { INFO_TIPO_ATIVIDADE, tipoAtividadeEfetivo } from "@/lib/tipoAtividade";
import { localizarSituacao } from "@/lib/i18n/calculo";
import type { Cenario, Cliente } from "@/lib/tipos";
import { useI18n } from "./IdiomaProvider";
/** SVG vetorial imprimível, com as posições do canvas e espaço para os títulos completos. */
export default function DesenhoFluxo({
  cenario,
  cliente,
  semCustos = false,
  recorte,
  desenho,
}: {
  cenario: Cenario;
  cliente: Cliente;
  /** Modo "Compartilhável": não desenha R$ nem avisos de custo incompleto (só horas e tempos). */
  semCustos?: boolean;
  desenho?: ReturnType<typeof layoutDesenho>;
  /** Mostra um bloco de atividades inteiras, ampliado para impressão. */
  recorte?: { x: number; y: number; altura: number; ids: string[]; idsRotulos: string[]; largura: number; rotulo: string };
}) {
  const { t } = useI18n();
  const seta = useId().replace(/:/g, "");
  const { largura, altura, formas, ligacoes } = desenho ?? layoutDesenho(cenario, cliente.cargos, !semCustos);
  if (!formas.length) return <p>{t("desenho.semElementos")}</p>;
  const forma = (f: (typeof formas)[number]) => {
    const { largura: w, altura: h, tipo, node, tituloForma } = f,
      c = custoEtapa(node, cliente),
      atividade = tipo === "etapa",
      sub = tipo === "subprocesso";
    const logos = resumirLogos(c.sistemas);
    const infoTipo = atividade ? INFO_TIPO_ATIVIDADE[tipoAtividadeEfetivo(node.data).tipo] : null;
    const deslocamento = tituloForma.deslocamento;
    const alinhadoAoTopo = atividade || sub || tipo === "raia";
    const xTitulo = alinhadoAoTopo ? RECUO_TITULO : f.legenda ? f.legenda.x - f.x + f.legenda.largura / 2 : w / 2;
    const yTitulo = alinhadoAoTopo ? 22 : f.legenda ? f.legenda.y - f.y + 11 : h / 2 + 4 - deslocamento / 2;
    const ref = cliente.fluxos.find((x) => x.id === node.data.fluxoRefId);
    const proposto = cliente.fluxos.some((x) => x.proposto === cenario);
    const resumoRef = sub && ref ? resumoCenario(proposto ? (ref.proposto ?? ref.atual) : ref.atual, cliente, undefined, proposto ? "proposto" : "atual") : null;
    const mensal = resumoRef ? resumoRef.totalMensal : c.mensal;
    // F3-G: nunca R$ 0 silencioso — subprocesso sem fluxo ou com atividades incompletas é sinalizado.
    const subIncompleto = sub && (!resumoRef || contarIncompletas(resumoRef) > 0 || resumoRef.recursosIncompletos.length > 0);
    return (
      <g key={f.id} transform={`translate(${f.x} ${f.y})`} data-forma={tipo} data-id={f.id}>
        <title>{node.data.label}</title>
        {tipo === "inicio" || tipo === "fim" ? (
          <ellipse
            cx={w / 2}
            cy={h / 2}
            rx={w / 2 - 2}
            ry={h / 2 - 2}
            fill="white"
            stroke="#475569"
            strokeWidth={tipo === "fim" ? 4 : 2}
          />
        ) : tipo === "decisao" ? (
          <polygon
            points={`${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}`}
            fill="#fffbeb"
            stroke="#a16207"
          />
        ) : (
          <rect
            width={w}
            height={h}
            rx={tipo === "raia" ? 0 : 8}
            fill={
              tipo === "raia"
                ? "#eff6ff"
                : "#fff"
            }
            stroke={infoTipo?.cor ?? "#64748b"}
          />
        )}
        <text
          x={xTitulo}
          y={yTitulo}
          textAnchor={alinhadoAoTopo ? "start" : "middle"}
          fontSize={tituloForma.fonte}
          fill="#111827"
        >
          {tituloForma.linhas.map((linha, i) => (
            <tspan key={i} x={xTitulo} y={yTitulo + i * PASSO_TITULO}>{linha}</tspan>
          ))}
        </text>
        {(atividade || sub) && (
          <>
            {sub ? (
              <text x={10} y={(atividade ? 56 : 43) + deslocamento} fontSize={11} fill="#64748b">
                {ref?.nome ?? t("desenho.referenciaInvalida")}
              </text>
            ) : (() => {
              const cargo = linhasCargo(c.cargoNome ?? t("card.semCargo"), larguraCargo(w, c.sistemas.length));
              const y = (cargo.linhas.length > 1 ? 52 : 56) + deslocamento;
              return (
                <text x={10} y={y} fontSize={cargo.fonte} fill="#64748b" data-cargo>
                  {cargo.linhas.map((linha, i) => <tspan key={i} x={10} y={y + i * 10}>{linha}{i < cargo.linhas.length - 1 ? " " : ""}</tspan>)}
                </text>
              );
            })()}
            {semCustos ? null : atividade && situacaoCusto(c).estado !== "completo" ? (
              <text x={10} y={h - 10} fontSize={11} fill="#b45309">
                ⚠ {localizarSituacao(situacaoCusto(c)).texto}
              </text>
            ) : sub && !ref ? (
              <text x={10} y={h - 10} fontSize={11} fill="#b45309">
                ⚠ {t("desenho.semFluxoApontado")}
              </text>
            ) : subIncompleto ? (
              <text x={10} y={h - 10} fontSize={12} fill="#b45309">
                {formatarBRL(mensal, "mês")} ⚠ {t("sub.subestimado")}
              </text>
            ) : (
              <text x={10} y={h - 10} fontSize={12} fill="#1d4ed8">
                {formatarBRL(mensal, "mês")}
              </text>
            )}
            {atividade && c.tempoMinutos > 0 && (
              <text x={w - 10} y={h - 10} fontSize={11} fill="#64748b" textAnchor="end">
                {formatarDuracao(c.tempoMinutos)}
              </text>
            )}
          </>
        )}
        {atividade && (
          <>
            {infoTipo && (
              <text x={10} y={38 + deslocamento} fontSize={11} fill={infoTipo.cor}>
                {infoTipo.rotulo}
              </text>
            )}
            <g transform={`translate(${w - 10 - logos.visiveis.length * 22 - (logos.restantes.length ? 30 : 0)} ${43 + deslocamento})`}>
              {logos.visiveis.map((s, i) => (
                <g key={s.id} transform={`translate(${i * 22} 0)`}>
                  <LogoSistema sistema={s} tamanho={18} svg />
                </g>
              ))}
              {logos.restantes.length > 0 && (
                <text x={logos.visiveis.length * 22} y={13} fontSize={11} fill="#64748b">
                  <title>{logos.restantes.map((s) => s.nome).join(", ")}</title>
                  +{logos.restantes.length}
                </text>
              )}
            </g>
          </>
        )}
      </g>
    );
  };
  return (
    <svg
      viewBox={recorte ? `${recorte.x} ${recorte.y} ${recorte.largura} ${recorte.altura}` : `0 0 ${largura} ${altura}`}
      className="mx-auto w-full h-auto max-h-[650px] border rounded-md bg-white"
      style={recorte ? { maxWidth: recorte.largura * 1.35 } : undefined}
      role="img"
      data-desenho={recorte ? "recorte" : "processo"}
      aria-label={recorte?.rotulo ?? t("desenho.processo")}
    >
      <defs>
        {[[seta, "#64748b"], [`${seta}-passagem`, COR_HANDOFF]].map(([id, cor]) => (
          <marker key={id} id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill={cor} />
          </marker>
        ))}
      </defs>
      {formas.filter((f) => f.tipo === "raia").map(forma)}
      {ligacoes.map(({ id, origemId, d, rx, ry, retorno, rotulo: { texto, tom, soIcone, passagem } }) => (
        <g key={id}>
          <path
            d={d}
            fill="none"
            stroke={passagem ? COR_HANDOFF : "#64748b"}
            strokeWidth={1.5}
            strokeDasharray={retorno ? "6 4" : undefined}
            markerEnd={`url(#${passagem ? `${seta}-passagem` : seta})`}
          />
          {texto && (!recorte || recorte.idsRotulos.includes(id)) && (
            <text
              data-origem={origemId}
              x={rx}
              y={ry}
              textAnchor={soIcone ? "middle" : undefined}
              dominantBaseline={soIcone ? "central" : undefined}
              fontSize={11}
              fontWeight={tom ? 600 : undefined}
              fill={soIcone ? COR_HANDOFF : "#334155"}
              stroke="white"
              strokeWidth={3}
              paintOrder="stroke"
              aria-label={passagem ? `${texto} — ${passagem}` : undefined}
            >
              {passagem && <title>{passagem}</title>}
              {texto}
            </text>
          )}
        </g>
      ))}
      {formas.filter((f) => f.tipo !== "raia" && (!recorte || recorte.ids.includes(f.id))).map(forma)}
    </svg>
  );
}
