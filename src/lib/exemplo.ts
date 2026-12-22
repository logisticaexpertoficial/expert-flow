import { agoraISO, novoId } from "./id.ts";
import type { Cenario, DadosApp, EtapaNode, ModoExecucao } from "./tipos.ts";
import { VERSAO_DADOS } from "./tipos.ts";

// Dados de exemplo para a primeira abertura.

function etapa(
  id: string,
  x: number,
  label: string,
  tempoMinutos: number,
  frequenciaMensal: number,
  cargoId: string | null,
  sistemaIds: string[] = [],
  modo: ModoExecucao = sistemaIds.length ? "hibrida" : "manual",
): EtapaNode {
  return {
    id,
    type: "etapa",
    position: { x, y: 120 },
    data: { exemplo: true, label, tempoMinutos, frequenciaMensal, cargoId, custoHoraManual: null, sistemaIds, modo },
  };
}

/** UX-18: no app, o exemplo abre completo (Início → … → Fim), sem "2 problemas no fluxo" na primeira impressão. Sem custo. */
function marco(id: string, tipo: "inicio" | "fim", x: number, label: string): EtapaNode {
  return {
    id,
    type: tipo,
    position: { x, y: 156 },
    data: { label, tempoMinutos: 0, frequenciaMensal: 0, cargoId: null, custoHoraManual: null, sistemaIds: [], modo: "manual" },
  };
}

function encadear(nodes: EtapaNode[]): Cenario {
  const edges = nodes.slice(1).map((n, i) => ({ id: `e-${nodes[i].id}-${n.id}`, source: nodes[i].id, target: n.id }));
  return { nodes, edges };
}

export function criarDadosExemplo(opcoes: { comMarcos?: boolean } = {}): DadosApp {
  const comMarcos = opcoes.comMarcos === true;
  const agora = agoraISO();
  const recep = "cargo-recepcao";
  const analista = "cargo-analista";
  const gerente = "cargo-gerente";
  const erp = "sis-erp";
  const robo = "sis-robo";
  const impressora = "rec-impressora";

  const atual = encadear([
    ...(comMarcos ? [marco("inicio", "inicio", -96, "Início")] : []),
    etapa("receber", 0, "Receber guias", 10, 400, recep),
    etapa("conferir", 260, "Conferir guias", 15, 400, analista),
    etapa("lancar", 520, "Lançar no ERP", 8, 400, analista, [erp]),
    etapa("aprovar", 780, "Aprovar lote", 60, 4, gerente, [erp]),
    ...(comMarcos ? [marco("fim", "fim", 1028, "Fim")] : []),
  ]);
  // Recurso físico de demonstração: a recepção imprime as guias.
  atual.nodes.find((n) => n.id === "receber")!.data.recursoIds = [impressora];
  const proposto = encadear([
    ...(comMarcos ? [marco("inicio", "inicio", -96, "Início")] : []),
    etapa("receber", 0, "Receber guias", 10, 400, recep),
    etapa("lancar", 260, "Lançar no ERP", 3, 400, analista, [erp, robo]),
    etapa("excecoes", 520, "Revisar exceções", 20, 40, analista, [robo]),
    etapa("aprovar", 780, "Aprovar lote", 60, 4, gerente, [erp]),
    ...(comMarcos ? [marco("fim", "fim", 1028, "Fim")] : []),
  ]);
  proposto.nodes.find((n) => n.id === "receber")!.data.recursoIds = [impressora];

  return {
    versao: VERSAO_DADOS,
    clientes: [
      {
        id: novoId("cli-"),
        exemplo: true, nome: "Clínica Exemplo",
        cargos: [
          { id: recep, exemplo: true, nome: "Recepcionista", custoHora: 35 },
          { id: analista, exemplo: true, nome: "Analista de faturamento", custoHora: 80 },
          { id: gerente, exemplo: true, nome: "Gerente administrativo", custoHora: 150 },
        ],
        sistemas: [
          { id: erp, exemplo: true, nome: "ERP", logo: null, custoMensal: 600, custoPorUso: null },
          { id: robo, exemplo: true, nome: "Robô de conferência", logo: null, custoMensal: 400, custoPorUso: 0.5 },
        ],
        recursos: [
          { id: impressora, exemplo: true, nome: "Impressora de guias", tipo: "impressora", quantidade: 2, horasPrevistas: 132, modoCusto: "mensal", custoHora: null, custoMensal: 120, horasReferencia: 176, notas: "Locação com manutenção." },
        ],
        fluxos: [
          {
            id: novoId("flx-"),
            exemplo: true, nome: "Faturamento de convênios",
            atual,
            proposto,
            premissas: "Volumes informados pela equipe em entrevista; não auditados.",
            criadoEm: agora,
            atualizadoEm: agora,
          },
        ],
        criadoEm: agora,
        atualizadoEm: agora,
      },
    ],
  };
}
