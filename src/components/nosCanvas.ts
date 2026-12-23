import NoEtapa from "./NoEtapa";
import NoElemento from "./NoElemento";
import ArestaRota from "./ArestaRota";

export const nodeTypes = {
  etapa: NoEtapa,
  inicio: NoElemento,
  fim: NoElemento,
  decisao: NoElemento,
  subprocesso: NoElemento,
  raia: NoElemento,
};

/** Reteste de 23/12: o degrau padrão ("smoothstep") passa a desviar dos cards. Mesmo nome, mesmo visual. */
export const edgeTypes = {
  smoothstep: ArestaRota,
};
