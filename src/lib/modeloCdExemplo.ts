import { HANDLE_ENTRADA_TOPO, tamanhoNo } from "./elementos.ts";
import { linha, montar, type Lig, type Passo } from "./modeloArmazemReferencia.ts";
import { atribuirRaias } from "./raias.ts";
import type { Cargo, Cenario, Recurso, Sistema, TipoAtividade } from "./tipos.ts";

export const NOME_CLIENTE_CD_EXEMPLO = "CD Exemplo";
export const NOME_FLUXO_CD_EXEMPLO = "Recebimento e armazenagem";

const C = {
  porteiro: "car-cd-porteiro",
  conferente: "car-cd-conferente",
  empilhadeira: "car-cd-empilhadeira",
  assistente: "car-cd-assistente",
  lider: "car-cd-lider",
} as const;
export const CARGOS_CD_EXEMPLO: Cargo[] = [
  { id: C.porteiro, nome: "Porteiro", custoHora: 19 },
  { id: C.conferente, nome: "Conferente", custoHora: 22 },
  { id: C.empilhadeira, nome: "Operador de empilhadeira", custoHora: 24 },
  { id: C.assistente, nome: "Assistente administrativo", custoHora: 23 },
  { id: C.lider, nome: "Líder de recebimento", custoHora: 35 },
];

const S = { erp: "sis-cd-erp", planilha: "sis-cd-planilha", wms: "sis-cd-wms", rf: "sis-cd-rf" } as const;
export const SISTEMAS_CD_EXEMPLO: Sistema[] = [
  { id: S.erp, nome: "ERP", logo: null, custoMensal: 2500, custoPorUso: null },
  { id: S.planilha, nome: "Planilha", logo: null, custoMensal: 0, custoPorUso: null },
  { id: S.wms, nome: "WMS", logo: null, custoMensal: 3500, custoPorUso: null },
  { id: S.rf, nome: "Coletor de dados (RF/código de barras)", logo: null, custoMensal: 800, custoPorUso: null },
];

const EMPILHADEIRA = "rec-cd-empilhadeira";
export const RECURSOS_CD_EXEMPLO: Recurso[] = [
  {
    id: EMPILHADEIRA, nome: "Empilhadeira", tipo: "empilhadeira",
    quantidade: 2, horasPrevistas: 130, modoCusto: "mensal", custoHora: null, custoMensal: 5500, horasReferencia: 176,
    notas: "Locação por unidade. Mesmo rateio de uso para descarga e armazenagem nos dois cenários.",
  },
];

const DIAS_UTEIS = 22;
const CARGAS_DIA = 12;
const PALETES_CARGA = 8;
const LINHAS_NF_CARGA = 20;
const CARGAS = DIAS_UTEIS * CARGAS_DIA;
const PALETES = CARGAS * PALETES_CARGA;
const DIVERGENCIAS = 32;

export const PREMISSAS_CD_EXEMPLO = [
  "Valores de exemplo para demonstração — revisar antes de usar com cliente.",
  `CD de porte médio em SP: ${DIAS_UTEIS} dias úteis/mês × ${CARGAS_DIA} cargas/dia = ${CARGAS} cargas/mês. Em média, ${PALETES_CARGA} paletes e ${LINHAS_NF_CARGA} linhas de NF por carga. Frequências por carga, por palete (${PALETES}/mês) ou por exceção (${DIVERGENCIAS} cargas divergentes/mês nos dois cenários).`,
  "Tempos, volumes, salários e mensalidades são valores de exemplo. O custo/hora vai de R$ 19 a R$ 35 com encargos CLT e benefícios. Os tempos representam esforço de trabalho. O tempo de espera na fila e o tempo de máquina nas integrações ficam fora do esforço de pessoal.",
  "Proposto: o fornecedor reserva a janela no portal do WMS e envia o ASN (aviso eletrônico de embarque) antes da chegada. O conferente registra a contagem cega no coletor sem visualizar a quantidade esperada. O WMS compara com o ASN, encaminha divergências para o líder e integra a entrada aceita ao ERP com a NF.",
  "Armazenagem dirigida com confirmação por leitura do endereço e da etiqueta LPN (identificador do palete). ERP e empilhadeiras são compartilhados pelos dois cenários. O WMS inclui o portal, e os coletores RF são locados. O cálculo mensal exclui implantação e treinamento.",
  "Referência de boas práticas de armazenagem: receber, verificar e transferir o produto ao estoque.",
].join("\n");

const FASES = ["Portaria e agendamento", "Recebimento físico", "Entrada no sistema", "Armazenagem"];

type PassoCd =
  | (Passo & { tipo: "inicio" | "fim" | "decisao"; tipoAtividade?: never })
  | (Passo & {
      tipo?: "etapa";
      min: number;
      freq: number;
      cargo: string;
      sis: string[];
      modo: "manual" | "sistema" | "automatica";
      tipoAtividade: TipoAtividade;
    });

const FINAL: Lig[] = [
  ["decisao", "excecao", "Sim", "baixo"],
  ["decisao", "entrada", "Não"],
  ["excecao", "entrada"],
  ...linha(["entrada", "endereco", "mover", "saldo", "fim"]),
];

function montarCd(passos: PassoCd[], ligs: Lig[]): Cenario {
  const cenario = montar(FASES, passos, [...ligs, ...FINAL]);
  const tipos = new Map(passos.map((p) => [p.id, p.tipoAtividade]));
  const [, recebimento, entrada] = cenario.nodes;
  const alturaExtra = 80;
  // Mantém a exceção abaixo do losango, na mesma fase, com espaço para o conector Sim.
  return atribuirRaias({
    nodes: cenario.nodes.map((n) => {
      if (n === recebimento) {
        return { ...n, style: { width: tamanhoNo(n).largura, height: tamanhoNo(n).altura + alturaExtra } };
      }
      const deslocamento = n.id === "excecao" ? 115 : n.position.y >= entrada.position.y ? alturaExtra : 0;
      const tipoAtividade = tipos.get(n.id);
      return {
        ...n,
        position: { ...n.position, y: n.position.y + deslocamento },
        data: tipoAtividade ? { ...n.data, tipoAtividade } : n.data,
      };
    }),
    edges: cenario.edges.map((e) => e.target === "excecao" ? { ...e, targetHandle: HANDLE_ENTRADA_TOPO } : e),
  });
}

export function cenariosCdExemplo(): { atual: Cenario; proposto: Cenario } {
  const inicio: PassoCd = { id: "ini", tipo: "inicio", label: "Início", raia: 0, col: 0 };
  const descarga: PassoCd = { id: "descarga", label: "Descarregar caminhão", raia: 1, col: 4, min: 25, freq: CARGAS, cargo: C.empilhadeira, sis: [], modo: "manual", tipoAtividade: "manual", rec: [EMPILHADEIRA] };
  const decisao: PassoCd = { id: "decisao", tipo: "decisao", label: "Divergência?", raia: 1, col: 7 };
  const fim: PassoCd = { id: "fim", tipo: "fim", label: "Carga armazenada", raia: 3, col: 12 };

  const atual = montarCd([
    inicio,
    { id: "chegada", label: "Receber caminhão sem agenda (fila)", raia: 0, col: 2, min: 5, freq: CARGAS, cargo: C.porteiro, sis: [], modo: "manual", tipoAtividade: "recebimento" },
    { id: "papel", label: "Conferir NF e romaneio em papel na portaria", raia: 0, col: 3, min: 12, freq: CARGAS, cargo: C.porteiro, sis: [], modo: "manual", tipoAtividade: "manual" },
    descarga,
    { id: "contagem", label: "Contar volumes manualmente", raia: 1, col: 5, min: 28, freq: CARGAS, cargo: C.conferente, sis: [], modo: "manual", tipoAtividade: "manual" },
    { id: "conferencia-nf", label: "Conferir contagem contra a NF", raia: 1, col: 6, min: 18, freq: CARGAS, cargo: C.conferente, sis: [], modo: "manual", tipoAtividade: "manual" },
    decisao,
    { id: "excecao", label: "Tratar divergência por e-mail com fornecedor/compras", raia: 1, col: 7, min: 24, freq: DIVERGENCIAS, cargo: C.lider, sis: [], modo: "sistema", tipoAtividade: "envio" },
    { id: "entrada", label: "Digitar NF e itens no ERP e na planilha paralela", raia: 2, col: 8, min: 24, freq: CARGAS, cargo: C.assistente, sis: [S.erp, S.planilha], modo: "sistema", tipoAtividade: "sistema" },
    { id: "endereco", label: "Escolher endereço de cabeça", raia: 3, col: 9, min: 1.5, freq: PALETES, cargo: C.empilhadeira, sis: [], modo: "manual", tipoAtividade: "manual" },
    { id: "mover", label: "Mover palete com empilhadeira", raia: 3, col: 10, min: 4, freq: PALETES, cargo: C.empilhadeira, sis: [], modo: "manual", tipoAtividade: "manual", rec: [EMPILHADEIRA] },
    { id: "saldo", label: "Atualizar saldo por endereço depois na planilha, sem confirmação", raia: 3, col: 11, min: 1.4, freq: PALETES, cargo: C.assistente, sis: [S.planilha], modo: "sistema", tipoAtividade: "sistema" },
    fim,
  ], linha(["ini", "chegada", "papel", "descarga", "contagem", "conferencia-nf", "decisao"]));

  const proposto = montarCd([
    inicio,
    { id: "agenda", label: "Validar janela de doca reservada pelo fornecedor no portal", raia: 0, col: 1, min: 2, freq: CARGAS, cargo: C.porteiro, sis: [S.wms], modo: "sistema", tipoAtividade: "sistema" },
    { id: "asn", label: "Receber ASN eletrônico antes da chegada", raia: 0, col: 2, min: 0, freq: CARGAS, cargo: C.assistente, sis: [S.wms], modo: "automatica", tipoAtividade: "recebimento" },
    { id: "chegada", label: "Receber caminhão na janela agendada", raia: 0, col: 3, min: 5, freq: CARGAS, cargo: C.porteiro, sis: [S.wms], modo: "sistema", tipoAtividade: "recebimento" },
    descarga,
    { id: "contagem", label: "Conferência cega por coletor: ler códigos e cruzar com ASN", raia: 1, col: 5, min: 15, freq: CARGAS, cargo: C.conferente, sis: [S.wms, S.rf], modo: "sistema", tipoAtividade: "sistema" },
    decisao,
    { id: "excecao", label: "Tratar exceção de recebimento no WMS", raia: 1, col: 7, min: 12, freq: DIVERGENCIAS, cargo: C.lider, sis: [S.wms], modo: "sistema", tipoAtividade: "sistema" },
    { id: "entrada", label: "Dar entrada automática no WMS/ERP (ASN/NF)", raia: 2, col: 8, min: 0, freq: CARGAS, cargo: C.assistente, sis: [S.wms, S.erp], modo: "automatica", tipoAtividade: "automatica" },
    { id: "endereco", label: "WMS sugere endereço de armazenagem", raia: 3, col: 9, min: 0, freq: PALETES, cargo: C.empilhadeira, sis: [S.wms, S.rf], modo: "automatica", tipoAtividade: "automatica" },
    { id: "mover", label: "Mover palete com empilhadeira ao endereço sugerido", raia: 3, col: 10, min: 3.4, freq: PALETES, cargo: C.empilhadeira, sis: [], modo: "manual", tipoAtividade: "manual", rec: [EMPILHADEIRA] },
    { id: "saldo", label: "Confirmar armazenagem: bipar endereço e etiqueta LPN", raia: 3, col: 11, min: 0.4, freq: PALETES, cargo: C.empilhadeira, sis: [S.wms, S.rf], modo: "sistema", tipoAtividade: "sistema" },
    fim,
  ], linha(["ini", "agenda", "asn", "chegada", "descarga", "contagem", "decisao"]));

  return { atual, proposto };
}
