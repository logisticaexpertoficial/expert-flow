import { formatarBRL, formatarNumero } from "@/lib/formato";
import { condicoesDoFluxo, ordemDoFluxo } from "@/lib/listaCelular";
import { INFO_MODO } from "@/lib/modos";
import { INFO_TIPO_ATIVIDADE } from "@/lib/tipoAtividade";
import { linhasTabela } from "@/lib/tabela";
import type { Cliente, Fluxo, NomeCenario } from "@/lib/tipos";

export default function ListaCelular({ cliente, fluxo, aberto, selecionar }: {
  cliente: Cliente; fluxo: Fluxo; aberto: NomeCenario; selecionar: (id: string) => void;
}) {
  const cenario = fluxo[aberto] ?? fluxo.atual;
  const ordem = ordemDoFluxo(cenario);
  const condicoes = condicoesDoFluxo(cenario);
  const tempos = new Map(cenario.nodes.map(n => [n.id, n.data.tempoMinutos]));
  const linhas = linhasTabela(fluxo, aberto, cliente).sort((a, b) => ordem.get(a.id)! - ordem.get(b.id)!);
  return (
    <section key={fluxo.id} aria-label="Atividades do fluxo" className="min-w-0 flex-1 overflow-y-auto bg-gray-50 p-3 [overflow-wrap:anywhere]">
      <h2 className="mb-3 font-semibold text-gray-800">{fluxo.nome}</h2>
      {!linhas.length && <p>Abra o Mapa para adicionar atividades.</p>}
      <ol className="space-y-2">
        {linhas.map((l, i) => {
          const tipo = INFO_TIPO_ATIVIDADE[l.tipo].rotulo;
          const modo = INFO_MODO[l.modo].rotulo;
          const valor = l.gap ?? 0;
          const selo = l.statusGap === "nova" ? "Nova" : Math.abs(valor) >= 0.005
            ? (valor > 0 ? "Economia de " : "Aumento de ") + formatarBRL(Math.abs(valor))
            : l.statusGap === "alterada" ? "Alterada" : "Sem alteração";
          return <li key={l.id}>
            <button onClick={() => selecionar(l.id)} className="w-full rounded-xl border bg-white p-3 text-left text-sm shadow-sm active:bg-blue-50">
              <span className="block font-semibold text-gray-900"><span className="mr-2 text-blue-700">{i + 1}.</span>{l.nome}</span>
              {condicoes.has(l.id) && <span data-testid="condicao-decisao" className="mt-1 inline-block rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900">{condicoes.get(l.id)}</span>}
              <span className="my-1 block text-gray-600">{tipo === modo ? modo : "Tipo: " + tipo + " · Modo: " + modo}{l.cargoNome && " · " + l.cargoNome}</span>
              <span className="flex flex-wrap justify-between gap-1 tabular-nums">
                {formatarNumero(tempos.get(l.id) ?? 0)} min
                <strong>{formatarBRL(l.mensal, "mês")}</strong>
              </span>
              {l.situacao.estado !== "completo" && <span className="block text-xs text-amber-800">{l.situacao.texto}</span>}
              {aberto === "proposto" && <span className="mt-1 inline-block rounded-md bg-blue-50 px-2 py-1 text-xs text-blue-800">{selo}</span>}
            </button>
          </li>;
        })}
      </ol>
    </section>
  );
}
