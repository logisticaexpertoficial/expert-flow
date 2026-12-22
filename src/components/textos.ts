// Textos de regras exibidos em mais de uma tela (painel, sistemas e relatório).

export const REGRA_PESSOAS =
  "Custo de pessoas = (tempo da atividade em minutos ÷ 60) × vezes por mês × custo/hora. O custo/hora vem do cargo da atividade, a menos que tenha sido sobrescrito na própria atividade. Valor anual = 12 × mensal.";

export const REGRA_SISTEMAS =
  "Regra dos sistemas: o custo MENSAL (assinatura/licença) conta uma vez por fluxo, com o valor integral, para cada sistema usado por pelo menos uma atividade — não é rateado entre atividades. Com subprocessos, cada sistema conta uma única vez no fluxo pai, mesmo que apareça em vários subprocessos. O custo POR USO (opcional) é multiplicado pela frequência mensal de cada atividade que usa o sistema e entra no custo da atividade.";

export const REGRA_SISTEMAS_CURTA =
  "Mensal: conta 1× por fluxo. Por uso: R$ por execução × vezes/mês da atividade.";

export const REGRA_EQUIPAMENTOS =
  "Regra dos equipamentos (Recursos): custo estimado = quantidade × horas previstas por unidade × custo/hora. O custo/hora é informado direto ou calculado como custo mensal por unidade ÷ horas de referência (as horas que o custo mensal cobre, ex.: 1 turno = 176 h) — horas de referência não são o uso previsto. O custo estimado conta uma vez por fluxo para cada equipamento vinculado a pelo menos uma atividade, sem rateio entre atividades; com subprocessos, cada equipamento conta uma única vez no fluxo pai. O custo mensal digitado é só a base do R$/h e nunca é somado de novo.";

export const REGRA_ANTIDUPLICIDADE =
  "Sem contar duas vezes: Sistemas = software (licença, assinatura, custo por uso); Recursos = equipamento físico (locação, depreciação, manutenção). Se a locação de um coletor já está na mensalidade de um sistema, não informe custo para ele em Recursos.";

export const REGRA_SUBPROCESSOS =
  "Subprocessos: cada fluxo filho distinto conta 1× na árvore inteira, inclusive netos compartilhados (pessoas, uso e tempo). Sistemas mensais e equipamentos também contam 1× na árvore. Ramos compartilhados são atribuídos à primeira visita na ordem do desenho.";
