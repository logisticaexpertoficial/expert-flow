// Cartões dos modelos prontos em inglês. MODELOS (pt-BR) continua intacto: é o que se grava nos dados.
import type { IdModelo, Modelo } from "../modelos.ts";
import { idiomaAtivo, type Idioma } from "./index.ts";

export type ModeloEn = { nome: string; descricao: string; frente?: string; area: string };

export const MODELOS_EN: Record<IdModelo, ModeloEn> = {
  recebimento: {
    area: "Warehouse",
    frente: "Receiving",
    nome: "Receiving",
    descricao: "Paper invoice × PO matching and manual WMS entry → automatic ASN, RF scanner and license plate (LPN) created on the spot.",
  },
  armazenagem: {
    area: "Warehouse",
    frente: "Putaway",
    nome: "Putaway",
    descricao: "Printed list and batch posting → scanner-directed putaway and real-time stock balance.",
  },
  picking: {
    area: "Warehouse",
    frente: "Picking",
    nome: "Order picking",
    descricao: "Paper pick list and 100% checking → WMS waves, optimized route and exception-based checking.",
  },
  inventario: {
    area: "Warehouse",
    frente: "Inventory",
    nome: "Cycle counting",
    descricao: "Paper counts and manual adjustments → ABC tasks in the WMS and scanner-based counting.",
  },
  expedicao: {
    area: "Warehouse",
    frente: "Shipping",
    nome: "Shipping",
    descricao: "Manual packing list checking → scan against manifest and automatic tracking in the TMS.",
  },
  armazem: {
    area: "Warehouse",
    nome: "Reference warehouse model",
    descricao: "9 flows from receiving to shipping, with subprocesses and the order cycle.",
  },
  devolucoes: {
    area: "Warehouse",
    nome: "Returns (reverse logistics)",
    descricao: "Manual intake and disposition → RMA with code scanning, disposition rules and automatic refund.",
  },
  pcp: {
    area: "Production",
    nome: "Production planning — from plan to work order",
    descricao: "Spreadsheets and paper shop-floor reporting → S&OP in the ERP, APS and reporting in the MES.",
  },
  "cd-exemplo": {
    area: "Warehouse",
    nome: "Sample DC — Receiving and putaway",
    descricao: "Queues, paper and spreadsheets → dock scheduling, ASN, scanner checking and directed putaway. A reference for warehousing best practices.",
  },
};

/** Textos do cartão no idioma pedido. */
export function textoModelo(m: Modelo, idioma: Idioma = idiomaAtivo()): { nome: string; descricao: string; frente?: string; area: string } {
  return idioma === "en" ? MODELOS_EN[m.id] : { nome: m.nome, descricao: m.descricao, frente: m.frente, area: m.area };
}
