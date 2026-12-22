# Fórmulas financeiras

Fonte única: `resumoCenario` em `src/lib/custos.ts`. **Estas regras estão congeladas**: qualquer mudança exige justificativa, testes de regressão e aprovação do mantenedor.

## Atividade

- **Pessoas (mensal)** = `(minutos ÷ 60) × frequência mensal × custo/hora`.
  - O custo/hora manual da atividade prevalece sobre o do cargo.
  - Ano = 12 × mês.
- **Uso de sistemas (mensal)** = `R$ por execução × frequência mensal` (somado por sistema da atividade).
- **Custo direto da atividade** = pessoas + uso de sistemas.
- **Horas/mês da atividade** = `(minutos ÷ 60) × frequência mensal`.

## Fluxo

- **Mensalidade de sistema**: cada sistema usado conta **uma vez por fluxo**, sem rateio entre atividades. Na Visão do cliente, conta uma vez por cliente.
- **Equipamentos (recursos)**: `quantidade × horas previstas (por unidade) × custo/hora`, contado 1× por recurso no total do fluxo. O custo/hora vem direto ou de `custo mensal ÷ horas de referência`; as duas "horas" nunca se misturam.
- **Início, Fim, Decisão e Raia** não têm custo. **Decisões não dividem custos nem frequências.**
- **Subprocessos**: o fluxo apontado entra uma vez por referência distinta, sem multiplicar por frequência, no mesmo cenário (Atual se o filho não tiver Proposto). Pessoas e uso somam integralmente; a mensalidade de cada sistema conta uma vez na árvore inteira.
- **Total mensal** = pessoas + uso + mensalidades (1× por sistema) + equipamentos (1× por recurso). Total anual = 12 × mensal.

## Comparativo

**Resultado líquido** = total Atual − total Proposto (incluindo subprocessos, já descontadas as mensalidades). **Horas liberadas/mês** = horas Atual − horas Proposto. **Equivalente em pessoas** = horas liberadas ÷ 176 (`HORAS_FTE_MES`).

## Oportunidades

Atividades Manuais ou Híbridas do fluxo aberto. Pontuação de 0 a 100 = `round((100 ÷ 3) × (min(custo direto mensal ÷ 1000, 1) + min(frequência mensal ÷ 100, 1) + min(minutos por execução ÷ 60, 1)))`. É uma prioridade de análise, não uma previsão de economia nem de viabilidade técnica.

## Custo incompleto

Atividade sem tempo, frequência ou custo/hora **nunca** aparece como R$ 0 silencioso: é sinalizada como incompleta e o total é marcado como subestimado.

## Compartilhamento sem custos

O modo "sem valores em R$" remove R$/h, mensalidades e custos de recursos **dos dados exportados** (cópia; o original não muda). O motor aplicado a esses dados devolve R$ 0 por construção; por isso a visão compartilhada trabalha só com **horas**. Cobertura de teste: `tests/p2-sem-custos.test.ts` (inclui regressão do motor no original).
