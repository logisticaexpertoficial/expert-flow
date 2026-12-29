# Modelo de referência de armazém (v0.4.1)

Cliente-modelo com fluxos essenciais de armazém, desenhados segundo as boas práticas de armazenagem
(ciclo recebimento → armazenagem → reabastecimento → separação → embalagem → expedição, com inventário cíclico e
logística reversa). Serve de ponto de partida: duplique e ajuste volumes, tempos e custos ao cliente real.

> Os volumes e os tempos são **ilustrativos**. As boas práticas orientam a estrutura dos fluxos, os controles
> e as decisões. Os custos/hora e as mensalidades seguem referências do
> mercado brasileiro de 2025/2026 (premissas e fontes abaixo).

## Como carregar

1. **Pela interface:** abra **Modelos por área** na barra lateral. Em **Mais modelos**, clique em
   **Novo cliente com Armazém de referência — ciclo completo**.
   A ação é **adicional**: o modelo entra como novo cliente e nada é apagado (o `[TESTE] Clínica Exemplo` continua).
   Cada clique cria uma cópia independente, com ids novos.
2. **Por backup:** em **Importar backup**, escolha `tests/fixtures/modelo-armazem-referencia.json`
   (backup no formato `cliente`, versão de dados 3).
   Para regenerar o arquivo: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/gerar-modelo-referencia-armazem.ts`.

## Base de volumes (premissas comuns)

20 dias úteis/mês · 15 cargas recebidas/dia · 400 pedidos/dia. Cada fluxo traz as suas premissas operacionais no campo
**Premissas**, junto com as particularidades de volume (por exemplo, 8 paletes por carga, 12 carregamentos/dia e devoluções ≈ 3% dos pedidos).
Esses volumes descrevem um CD médio (B2B/e-commerce) e foram mantidos na revisão de mercado de 10/2026.

## Times / cargos (R$/h)

Premissa (revisão de mercado de 10/2026): **R$/h = (salário de admissão mediano em SP × 1,66 + R$ 900 de benefícios) ÷ 220 h**.

- Salários: Novo CAGED/MTE, admissões de set/2025 a ago/2026, consultados em divulgavagas.com.br e salario.com.br
  (separador: empregos.com.br).
- Fator 1,66: encargos CLT no Lucro Real (INSS patronal 20%, RAT ~2%, terceiros 5,8%, FGTS 8%, 13º, férias + 1/3 e provisão da multa do FGTS).
  No Simples Nacional (Anexo I/II), o fator cai para ~1,35–1,40.
- R$ 900/mês: vale-transporte, vale-refeição e seguro de vida (estimativa SP).
- 220 h é a jornada contratual. Com ~185 h produtivas (descontando pausas, treinamento e absenteísmo), o custo real fica ~19% maior.

| Cargo | Referência CAGED (CBO) | Salário mediano SP | R$/h |
|---|---|---|---|
| Conferente de recebimento | Conferente de carga e descarga (4142-15) | R$ 2.302 | 21,50 |
| Operador de empilhadeira | Operador de empilhadeira (7822-20) | R$ 2.618 | 24 |
| Separador | Separador de mercadorias | R$ 2.099 | 20 |
| Embalador | Embalador a mão (7841-05) | R$ 1.958 (média) | 19 |
| Conferente de expedição | Conferente de carga e descarga (4142-15) | R$ 2.302 | 21,50 |
| Analista de inventário | Analista de logística (2527-15) | R$ 3.617 | 31,50 |
| Supervisor de armazém | Supervisor de logística (4102-40) | R$ 4.630 | 39 |
| Analista de devoluções / qualidade | Analista de logística (2527-15) | R$ 3.617 | 31,50 |

## Sistemas

| Sistema | Mensalidade | Custo por uso | Referência de mercado BR 2025/2026 |
|---|---|---|---|
| WMS | R$ 4.500 | R$ 0,02 | WMS por assinatura para médias empresas: ~R$ 2.500–6.000/mês (Autolog Essencial: R$ 3.500/mês com 5 usuários, preço de 2020). WMS para pequenas empresas: R$ 60–1.200/mês |
| ERP / pedidos | R$ 2.500 | – | ERP para médias empresas (Sankhya/TOTVS, sob consulta). ERPs para pequenas empresas custam menos: Bling R$ 60–1.250, Tiny R$ 66–948, Omie a partir de R$ 309 |
| Coletor RF / aplicativo móvel | R$ 1.900 | – | ~10 coletores locados (Zebra EC50 ~R$ 179–190/un/mês; MC3300 ~R$ 299) |
| TMS leve / portal de transportadoras | R$ 800 | R$ 0,50 | Integra Cargo R$ 399/mês (até 300 NFs); FlashLMS Starter R$ 1.299,90/mês |
| Planilha de exceções | R$ 0 | – | – |

## Fluxos

Todos os fluxos operacionais (1 a 8) têm Início, Fim, decisões com saídas **Sim/Não**, fases por área e custos. Os modos manual,
híbrida e sistema aparecem nos cenários Atuais. O modo automática aparece nos cenários Propostos. O agregador (9) não tem decisões:
ele encadeia os subprocessos 1 a 6.

| Fluxo | Boas práticas | Atual (R$/mês) | Proposto (R$/mês) |
|---|---|---|---|
| [MODELO] 1. Recebimento | agendamento, NF/ASN × pedido de compra, inspeção de quantidade/lote, divergência vira exceção (fase Qualidade) | 37.851 | 33.589 |
| [MODELO] 2. Armazenagem (putaway) | armazenagem dirigida pelo WMS, confirmação de endereço por leitura de código | 28.088 | – |
| [MODELO] 3. Reabastecimento (replenishment) | mínimo/máximo da reserva para a área de separação, antecipado à onda | 33.483 | – |
| [MODELO] 4. Separação (picking) | ondas, sequência de endereços, leitura de código, tratamento de faltas | 53.327 | 33.578 |
| [MODELO] 5. Embalagem (packing) | conferência item × pedido, etiqueta, NF-e, não conformidade volta à separação | 38.167 | – |
| [MODELO] 6. Expedição | consolidação por transportadora, volumes × manifesto, rastreio | 32.557 | – |
| [MODELO] 7. Inventário cíclico | curva ABC, tolerância, análise de causa, ajuste com aprovação | 11.770 | 10.819 |
| [MODELO] 8. Devoluções (logística reversa) | RMA, inspeção, disposição (reestocar/quarentena/fornecedor/sucata) | 29.541 | – |
| [MODELO] 9. Ciclo do pedido no armazém | agregador com 6 subprocessos (1→6) | 140.406 | 113.695 |

Desde a v0.5.6 os totais incluem o **custo estimado dos equipamentos** (vinculados às atividades): quantidade ×
horas previstas × R$/h. No modelo: empilhadeira retrátil 3 × 150 h × (6.500 ÷ 176 h) = 16.619; paleteira elétrica
4 × 120 h × (1.800 ÷ 176 h) = 4.909; impressora 2 × 160 h × R$ 2/h = 640; docas próprias a R$ 0/h. Sem equipamentos, os
valores são os da v0.5.5 (agregador 118.237 / 91.527). Cada equipamento conta 1× por fluxo (inclusive no agregador:
+22.168), como a mensalidade de sistemas; o coletor RF fica só em Sistemas para não contar duas vezes.

Recebimento, Separação e Inventário cíclico têm o cenário **Proposto** (WMS + coletor RF, conferência por exceção). O agregador
também tem Proposto: ele soma o Proposto de cada subprocesso, quando houver, e o Atual dos demais.

No agregador, pessoas e custo por uso somam integralmente os subprocessos, mas a **mensalidade de cada sistema conta uma
única vez** (v0.4.1): WMS, ERP, coletor RF e TMS aparecem em vários subprocessos e entram 1× no total. Por isso o total do
agregador é menor que a soma das linhas 1 a 6 (Atual: 146.537 − 36.100 de mensalidades somadas + 7.800 consolidadas =
118.237; Proposto: 122.527 − 40.700 + 9.700 = 91.527). Antes desta correção (regra da v0.3) a mensalidade entrava uma
vez por subprocesso e o agregador mostrava 146.537 / 122.527.

### Tempos

Os tempos por atividade continuam ilustrativos. Na revisão de 10/2026, só a **Armazenagem** mudou: de 10,5 para 6,5 min por palete
(receber tarefa 2→1 min, deslocar até o endereço 6→3 min), ≈ 9 paletes/h no processo em papel. Referência: a St. Onge
(com base no WERC DC Measures 2025) cita 25 a 50 paletes/h para estocagem de palete fechado com armazenagem dirigida por RF.

## Limitações conhecidas

- Na lista "Subprocessos incluídos" do relatório, cada subprocesso mostra o seu total isolado (com as próprias mensalidades);
  a soma dessas linhas não é o total do agregador, que consolida as mensalidades 1× por sistema.
- Os sistemas não têm logo: o app mostra a inicial. Só PNG, JPEG e WebP são aceitos.
- Os tempos e os volumes são de demonstração. Valide-os com cronoanálise e com os dados do WMS do cliente.
- Custos/hora e mensalidades são referências de mercado (SP, 2025/2026), não cotações. Ajuste à região, ao regime tributário e às propostas comerciais do cliente.

## Validação

- `npm test`: 81 testes, incluindo `tests/modelo-armazem-referencia.test.ts` (estrutura, decisões, raias, custos, agregador sem ciclos, mensalidade única por sistema no agregador, ida e volta do backup e arquivo de teste) e `tests/subprocessos.test.ts` (consolidação pai + filhos + neto compartilhado).
- `npm run typecheck`.
- `npm run test:e2e`: inclui `e2e/modelo-armazem-referencia.spec.ts`, que carrega o modelo pela barra lateral e gera capturas em `.smoke/telas-modelo-armazem-referencia/`.
