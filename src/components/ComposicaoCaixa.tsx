"use client";

import { foco } from "@/lib/foco";
import { useState, type ReactNode } from "react";
import { X } from "lucide-react";
import {
  alternarVinculo,
  composicaoAtividade,
  resumoComposicao,
} from "@/lib/composicao";
import { rotuloTipoRecurso, tiposDoCliente } from "@/lib/recursos";
import { situacaoCusto, type CustoEtapa } from "@/lib/custos";
import { formatarBRL } from "@/lib/formato";
import { useBlueprint, type Cadastro } from "@/lib/store";
import type { Cliente, EtapaData } from "@/lib/tipos";
import { ICONE_CADASTRO } from "./AtalhosCadastro";
import { MAXIMO } from "@/lib/limitesNumericos";
import CampoNumero from "./CampoNumero";
import Dica from "./Dica";
import { INFO_MODO, ORDEM_MODOS } from "@/lib/modos";
import IconeModo from "./IconeModo";
import LogoSistema from "./LogoSistema";
import { nomesOutrosFluxos, textoCompartilhamento } from "@/lib/bloco5-painel";
import { REGRA_SISTEMAS_CURTA } from "./textos";


export const DICA_RESPONSAVEL = "O responsável define o custo/hora da atividade. Para outro valor só nesta atividade, use Avançado.";
export const DICA_ENVOLVIDOS =
  "Regra atual: só o responsável define o R$/h; os envolvidos aparecem na composição, mas não somam custo.";

type Props = {
  d: EtapaData;
  cliente: Cliente;
  custo: CustoEtapa;
  alterar: (parcial: Partial<EtapaData>) => void;
  /** Tempo, frequência e aplicação às demais atividades da fase. */
  meio?: ReactNode;
  outrosFluxos?: Map<string, number>;
};

export default function ComposicaoCaixa({ d, cliente, custo, alterar, meio, outrosFluxos }: Props) {
  const selecionar = useBlueprint((s) => s.selecionar);
  const comp = composicaoAtividade(d, cliente);
  const tipos = tiposDoCliente(cliente);
  const [aberto, setAberto] = useState<Cadastro | null>(null);
  const gerenciar = (c: Cadastro) => selecionar({ cadastro: c });
  const alternarLista = (c: Cadastro) => setAberto((a) => (a === c ? null : c));

  const cargo = cliente.cargos.find((c) => c.id === d.cargoId) ?? null;
  const sobrescrito = d.custoHoraManual !== null;
  const situacao = situacaoCusto(custo);
  const envolvidos = comp.gente.filter((g) => g.papel === "envolvido");
  const outrosCargos = cliente.cargos.filter((c) => c.id !== d.cargoId);
  const taxa = custo.custoHora;
  const resumo = resumoComposicao(comp);

  // B5: indicador no "Avançado" recolhido quando há configuração lá dentro.
  const configAvancada = [
    d.modo !== "manual" && `Modo: ${INFO_MODO[d.modo].rotulo}`,
    sobrescrito && "R$/h próprio",
    envolvidos.length > 0 && `${envolvidos.length} envolvido${envolvidos.length === 1 ? "" : "s"}`,
  ].filter(Boolean) as string[];

  return (
    <section data-testid="composicao-caixa" aria-label="Vínculos da atividade" className="rounded-lg border border-gray-200">
      <span data-testid="resumo-composicao" aria-label={resumo} className="sr-only">{resumo}</span>

      {/* ---------- Responsável + R$/h ---------- */}
      <div data-testid="eixo-gente" data-eixo="gente" data-ativo={aberto === "gente" ? "sim" : "nao"} className={`border-b border-gray-100 px-3 py-2 ${aberto === "gente" ? "bg-blue-50/60 shadow-[inset_3px_0_0_0_theme(colors.blue.500)]" : ""}`}>
        <div className="mb-1 flex items-center gap-1 text-xs font-medium text-gray-700">
          Responsável <Dica assunto="o responsável" texto={DICA_RESPONSAVEL} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Cargo"
            value={d.cargoId ?? ""}
            onChange={(e) =>
              e.target.value === "__gerenciar" ? gerenciar("gente") : e.target.value
                ? alterar({
                    cargoId: e.target.value,
                    custoHoraManual: null,
                    ...(d.envolvidosIds?.includes(e.target.value) ? { envolvidosIds: alternarVinculo(d.envolvidosIds, e.target.value, false) } : {}),
                  })
                : alterar({ cargoId: null, custoHoraManual: custo.custoHora })
            }
            className="min-w-[12rem] flex-1 rounded-md border bg-white px-2 py-1"
          >
            <option value="">— sem cargo —</option>
            {cliente.cargos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome} ({formatarBRL(c.custoHora, "h")})
              </option>
            ))}
            <option value="__gerenciar">Gerenciar cargos…</option>
          </select>
          <output data-testid="taxa-atividade" aria-label="R$/hora da atividade" data-origem={custo.origemCustoHora} className="shrink-0 text-sm tabular-nums">
            {formatarBRL(taxa, "h")}
            {sobrescrito ? <span className="block text-xs text-blue-700">próprio (Avançado)</span> : <span className="block text-xs text-gray-600">{cargo ? "do cargo" : "sem cargo"}</span>}
          </output>
        </div>
        {situacao.estado !== "completo" && (
          <div className="mt-1 text-xs text-amber-800" data-testid="aviso-custo-etapa">
            {situacao.texto} <Dica assunto="o custo incompleto" texto="O custo desta atividade está incompleto (não é R$ 0 de verdade)." />
          </div>
        )}
      </div>
      {meio && <div className="space-y-2 border-b border-gray-100 px-3 py-2">{meio}</div>}

      {/* ---------- Sistemas ---------- */}
      <Eixo
        id="sistemas"
        testid="sistemas-etapa"
        titulo="Sistemas"
        ativo={aberto === "sistemas"}
      >
        {(d.modo === "automatica" || d.modo === "sistema") && comp.sistemas.length === 0 && (
          <p className="mb-1 text-xs text-amber-800">Vincule o sistema que executa esta atividade.</p>
        )}
        {comp.sistemas.length > 0 && (
          <div data-testid="regra-sistemas-painel" className="flex items-center gap-1 text-xs text-gray-600">
            <span>Mensalidade conta 1× no fluxo, não nesta atividade</span>
            <Dica assunto="a mensalidade dos sistemas" lado="direita" texto={`${REGRA_SISTEMAS_CURTA}\nMensalidade: 1× por fluxo e 1× na visão do cliente. Compartilhamento considera Atual ou Proposto, incluindo subprocessos.`} />
          </div>
        )}
        <Chips
          itens={comp.sistemas.map((s) => ({
            id: s.id,
            nome: s.nome,
            detalhe: `${formatarBRL(s.custoMensal, "mês")}${s.custoPorUso ? ` + ${formatarBRL(s.custoPorUso)}/uso` : ""} · ${textoCompartilhamento(outrosFluxos?.get(s.id) ?? 0)} · No total do cliente a mensalidade conta 1×`,
            tooltip: nomesOutrosFluxos(cliente, useBlueprint.getState().fluxoId ?? "", s.id).join(", "),
            icone: <LogoSistema sistema={s} tamanho={14} />,
          }))}
          remover={(id) => alterar({ sistemaIds: alternarVinculo(d.sistemaIds, id, false) })}
        />
        <Vincular
          rotulo="Sistema"
          aberto={aberto === "sistemas"}
          alternar={() => alternarLista("sistemas")}
          vazio={cliente.sistemas.length === 0}
          textoVazio="Nenhum sistema cadastrado."
          gerenciar={() => gerenciar("sistemas")}
          rotuloGerenciar={cliente.sistemas.length ? "Gerenciar sistemas →" : "Cadastrar sistemas →"}
        >
          {cliente.sistemas.map((s) => (
            <ItemLista
              key={s.id}
              marcado={d.sistemaIds.includes(s.id)}
              onChange={(on) => alterar({ sistemaIds: alternarVinculo(d.sistemaIds, s.id, on) })}
              nome={s.nome}
              icone={<LogoSistema sistema={s} tamanho={16} />}
              detalhe={`${formatarBRL(s.custoMensal, "mês")}${s.custoPorUso ? ` + ${formatarBRL(s.custoPorUso)}/uso` : ""}`}
            />
          ))}
        </Vincular>
      </Eixo>

      {/* ---------- Recursos ---------- */}
      <Eixo
        id="recursos"
        testid="recursos-etapa"
        titulo="Recursos"
        dica="Recursos: conta 1× no fluxo, não nesta atividade."
        ativo={aberto === "recursos"}
      >

        <Chips
          itens={comp.recursos.map((r) => ({
            id: r.recurso.id,
            nome: r.recurso.nome,
            detalhe: `${r.custo.custoHora.valor === null ? "R$/h não informado" : `${formatarBRL(r.custo.custoHora.valor, "h")}`} · ${r.recurso.quantidade} un. · ${r.tipo} · ${r.custo.estado === "completo" ? `${formatarBRL(r.custo.mensal, "mês")}` : r.custo.texto.toLowerCase()}`,
          }))}
          remover={(id) => alterar({ recursoIds: alternarVinculo(d.recursoIds, id, false) })}
        />
        <Vincular
          rotulo="Recurso"
          aberto={aberto === "recursos"}
          alternar={() => alternarLista("recursos")}
          vazio={cliente.recursos.length === 0}
          textoVazio="Nenhum recurso cadastrado (empilhadeira, doca…)."
          gerenciar={() => gerenciar("recursos")}
          rotuloGerenciar={cliente.recursos.length ? "Gerenciar recursos →" : "Cadastrar recursos →"}
        >
          {cliente.recursos.map((r) => (
            <ItemLista
              key={r.id}
              marcado={!!d.recursoIds?.includes(r.id)}
              onChange={(on) => alterar({ recursoIds: alternarVinculo(d.recursoIds, r.id, on) })}
              nome={r.nome}
              detalhe={`${r.quantidade} un. · ${rotuloTipoRecurso(r, tipos)}`}
            />
          ))}
        </Vincular>
      </Eixo>

      {/* ---------- Avançado: modo, taxa própria e envolvidos ---------- */}
      <details data-testid="avancado-atividade" className="group px-3 py-2 text-xs">
        <summary className={`cursor-pointer select-none rounded-md text-gray-700 ${foco}`}>
          <span className="font-medium">Avançado</span>
          <span className="ml-2 inline-flex items-center gap-1 text-gray-600"><IconeModo modo={d.modo} /> {INFO_MODO[d.modo].rotulo}</span>
          {configAvancada.length > 0 && (
            <span data-testid="avancado-indicador" className="ml-1.5 rounded-full bg-blue-50 px-1.5 py-0.5 text-micro font-medium text-blue-800">
              {configAvancada.join(" · ")}
            </span>
          )}
        </summary>
        <div className="mt-2 space-y-3">
          <fieldset className="mt-2">
            <legend className="mb-1 flex items-center gap-1 text-xs text-gray-700">
              <span className="font-medium text-gray-800">Modo de execução</span>
              <Dica assunto={`o modo ${INFO_MODO[d.modo]?.rotulo ?? ""}`.trim()} texto={INFO_MODO[d.modo]?.descricao ?? ""} />
            </legend>
            <div className="grid grid-cols-2 gap-1" role="radiogroup" aria-label="Modo de execução">
              {ORDEM_MODOS.map((m) => {
                const ativo = d.modo === m;
                return (
                  <button
                    key={m}
                    role="radio"
                    aria-checked={ativo}
                    title={INFO_MODO[m].descricao}
                    onClick={() => alterar({ modo: m })}
                    className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-left text-xs ${ativo ? "font-medium text-gray-900" : "text-gray-700 hover:bg-gray-50"}`}
                    style={ativo ? { borderColor: INFO_MODO[m].cor, background: INFO_MODO[m].fundo } : undefined}
                  >
                    <IconeModo modo={m} /> {INFO_MODO[m].rotulo}
                  </button>
                );
              })}
            </div>
            {d.modo === "automatica" && d.tempoMinutos > 0 && (
              <button onClick={() => alterar({ tempoMinutos: 0 })} className="mt-1 text-xs text-blue-700 hover:underline">
                Zerar tempo de pessoa (custo só dos sistemas)
              </button>
            )}
          </fieldset>
          {!cargo && <label className="block">Custo/hora próprio (sem cargo)
            <CampoNumero maximo={MAXIMO.custoHora} ariaLabel="Custo/hora desta atividade (R$)" valor={d.custoHoraManual} onChange={(n) => alterar({ custoHoraManual: n ?? 0 })} />
          </label>}
          {cargo && (
            <div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={sobrescrito}
                  onChange={(e) => alterar({ custoHoraManual: e.target.checked ? cargo.custoHora : null })}
                />
                <span className="text-gray-700">Sobrescrever custo/hora do cargo</span>
              </label>
              {sobrescrito ? (
                <label className="mt-1.5 block">
                  <span className="mb-1 block text-gray-600">Custo/hora desta atividade (R$)</span>
                  <CampoNumero maximo={MAXIMO.custoHora} valor={d.custoHoraManual} onChange={(n) => alterar({ custoHoraManual: n ?? 0 })} />
                </label>
              ) : (
                <div className="mt-1 text-gray-600">
                  Custo/hora herdado: <strong className="text-gray-800">{formatarBRL(cargo.custoHora)}</strong>
                </div>
              )}
            </div>
          )}

          <div data-eixo="gente-envolvidos" data-ativo={aberto === "gente" ? "sim" : "nao"}>
            <span className="flex items-center gap-1 text-gray-700">
              Também envolvidos
              <Dica assunto="os envolvidos" texto={DICA_ENVOLVIDOS} lado="direita" />
            </span>
            <Chips
              itens={envolvidos.map((g) => ({ id: g.cargo.id, nome: g.cargo.nome, detalhe: `${formatarBRL(g.cargo.custoHora, "h")}` }))}
              remover={(id) => alterar({ envolvidosIds: alternarVinculo(d.envolvidosIds, id, false) })}
              testid="envolvidos-etapa"
            />
            <Vincular
              rotulo="Envolvido"
              aberto={aberto === "gente"}
              alternar={() => alternarLista("gente")}
              vazio={outrosCargos.length === 0}
              textoVazio={cliente.cargos.length ? "Não há outros cargos cadastrados." : "Nenhum cargo cadastrado."}
              gerenciar={() => gerenciar("gente")}
              rotuloGerenciar="Gerenciar cargos →"
            >
              {outrosCargos.map((c) => (
                <ItemLista
                  key={c.id}
                  marcado={!!d.envolvidosIds?.includes(c.id)}
                  onChange={(on) => alterar({ envolvidosIds: alternarVinculo(d.envolvidosIds, c.id, on) })}
                  nome={c.nome}
                  detalhe={`${formatarBRL(c.custoHora, "h")}${c.pessoas ? ` · ${c.pessoas} pessoa${c.pessoas === 1 ? "" : "s"}` : ""}`}
                />
              ))}
            </Vincular>
          </div>

        </div>
      </details>
    </section>
  );
}

function Eixo({
  id,
  testid,
  titulo,
  ativo,
  dica,
  children,
}: {
  id: Cadastro;
  testid: string;
  titulo: string;
  ativo: boolean;
  dica?: string;
  children: ReactNode;
}) {
  const Icone = ICONE_CADASTRO[id];
  return (
    <section
      id={`eixo-caixa-${id}`}
      data-testid={testid}
      data-eixo={id}
      data-ativo={ativo ? "sim" : "nao"}
      className={`border-b border-gray-100 px-3 py-2.5 transition-colors ${ativo ? "bg-blue-50/60 shadow-[inset_3px_0_0_0_theme(colors.blue.500)]" : ""}`}
    >
      <div className="mb-1 flex min-w-0 items-center gap-1 text-xs font-medium text-gray-700">
        <Icone size={14} aria-hidden="true" className={`shrink-0 ${ativo ? "text-blue-600" : "text-gray-600"}`} />
        <span className={`font-medium ${ativo ? "text-blue-800" : "text-gray-800"}`}>{titulo}</span>

        {dica && <Dica assunto={titulo.toLowerCase()} texto={dica} />}
      </div>
      {children}
    </section>
  );
}

function Chips({
  itens,
  remover,
  testid,
}: {
  itens: { id: string; nome: string; detalhe: string; tooltip?: string; icone?: ReactNode }[];
  remover: (id: string) => void;
  testid?: string;
}) {
  if (!itens.length) return testid ? <span data-testid={testid} /> : null;
  return (
    <ul data-testid={testid} className="mt-1 space-y-1">
      {itens.map((i) => (
        <li key={i.id} data-testid="vinculo" className="group flex items-center gap-1.5 rounded-md bg-gray-50 px-2 py-1 text-xs">
          {i.icone}
          <span className="min-w-0 flex-1">
            <span title={i.tooltip} className="font-medium text-gray-800">{i.nome}</span> <span className="text-gray-600">{i.detalhe}</span>
          </span>
          <button
            onClick={() => remover(i.id)}
            aria-label={`Remover vínculo ${i.nome}`}
            title="Remover desta atividade (o cadastro continua)"
            className={`shrink-0 rounded-md p-0.5 text-gray-600 hover:bg-gray-200 hover:text-gray-800 ${foco}`}
          >
            <X size={12} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** B3 — Vincular padronizado: "+ Item" abre o seletor; "Gerenciar →" fica no rodapé do seletor. */
function Vincular({
  rotulo,
  aberto,
  alternar,
  vazio,
  textoVazio,
  gerenciar,
  rotuloGerenciar,
  children,
}: {
  rotulo: string;
  aberto: boolean;
  alternar: () => void;
  vazio?: boolean;
  textoVazio?: string;
  gerenciar: () => void;
  rotuloGerenciar: string;
  children: ReactNode;
}) {
  const nome = rotulo.toLowerCase();
  return (
    <div className="mt-1">
      <button
        onClick={alternar}
        aria-expanded={aberto}
        title={aberto ? "Fechar a lista" : `Vincular ${nome} a esta atividade`}
        className={`rounded-md px-1 py-0.5 text-xs font-medium text-blue-700 hover:bg-blue-50 ${foco}`}
      >
        {aberto ? "Fechar lista" : `+ ${rotulo}`}
      </button>
      {aberto && (
        <div role="group" aria-label={`Vincular ${nome}`} className="mt-1 rounded-md border border-gray-200 bg-white">
          <div className="max-h-48 overflow-y-auto px-2 py-1">
            {vazio ? <p className="py-1 text-xs text-gray-600">{textoVazio}</p> : children}
          </div>
          <div className="border-t border-gray-100 px-2 py-1 text-right">
            <button onClick={gerenciar} className={`text-xs text-blue-700 hover:underline ${foco}`}>
              {rotuloGerenciar}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ItemLista({
  marcado,
  onChange,
  nome,
  detalhe,
  icone,
}: {
  marcado: boolean;
  onChange: (on: boolean) => void;
  nome: string;
  detalhe: string;
  icone?: ReactNode;
}) {
  return (
    <label className="flex items-center gap-2 py-0.5 text-sm">
      <input type="checkbox" checked={marcado} onChange={(e) => onChange(e.target.checked)} />
      {icone}
      <span className="min-w-0">
        {nome} <span className="text-xs text-gray-600">({detalhe})</span>
      </span>
    </label>
  );
}
