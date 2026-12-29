# [MODELO] CD Exemplo

[MODELO] Valores de exemplo para demonstração — revisar antes de usar com cliente.

Em **Modelos por área → Mais modelos**, escolha **Novo cliente** no cartão **CD Exemplo — Recebimento e armazenagem**. Cada uso cria um cliente com o fluxo **[MODELO] Recebimento e armazenagem**, pronto para abrir no comparativo Atual × Proposto.

## Fluxo

| Fase | Atual | Proposto |
| --- | --- | --- |
| Portaria e agendamento | Chegada sem janela, fila e conferência de NF e romaneio em papel | Fornecedor reserva janela no portal do WMS, envia ASN antecipado e é recebido na janela |
| Recebimento físico | Descarga, contagem manual e conferência contra a NF. A divergência segue por e-mail com fornecedor e compras | Descarga e contagem cega por coletor, seguida de comparação com o ASN. O líder resolve a divergência como exceção no WMS |
| Entrada no sistema | Digitação da NF e dos itens no ERP e na planilha paralela | Entrada automática no WMS e no ERP pela integração ASN/NF após aceite |
| Armazenagem (putaway) | Operador escolhe o endereço de cabeça e move o palete. O saldo é atualizado depois na planilha, sem confirmação do endereço | WMS sugere o endereço, operador move o palete e confirma a posição por leitura do endereço e da etiqueta LPN |

O recorte usa boas práticas de armazenagem para receber, verificar e transferir o produto ao estoque.

## Premissas

- **Volume**. CD médio em SP, com 22 dias úteis e 12 cargas por dia, totalizando 264 cargas/mês. Cada carga tem em média 8 paletes e 20 linhas de NF, o equivalente a 2.112 paletes e 5.280 linhas/mês. A frequência é por carga nas atividades de recebimento e entrada, por palete na armazenagem e por exceção no tratamento de divergências. Ambos os cenários preveem 32 cargas divergentes/mês.
- **Pessoas**. Taxas ilustrativas com encargos CLT e benefícios. Porteiro R$ 19/h, Conferente R$ 22/h, Operador de empilhadeira R$ 24/h, Assistente administrativo R$ 23/h e Líder de recebimento R$ 35/h.
- **Tempo**. Os minutos representam esforço de trabalho. A fila passiva fica fora do custo de pessoal. As integrações automáticas sem intervenção registram zero minuto de trabalho e identificam o cargo que acompanha o resultado.
- **Sistemas**. ERP R$ 2.500/mês nos dois cenários e planilha com custo incremental zero no Atual. No Proposto, WMS com portal a R$ 3.500/mês e locação de quatro coletores RF a R$ 200/mês por unidade.
- **Equipamentos**. Duas empilhadeiras a R$ 5.500/mês por unidade, com 176 horas de referência e 130 horas rateadas por unidade para o fluxo. O rateio de descarga e armazenagem é o mesmo nos dois cenários.

## Resultado mensal

| Indicador | Atual | Proposto |
| --- | ---: | ---: |
| Pessoas | R$ 17.170,64 | R$ 8.111,44 |
| Sistemas | R$ 2.500,00 | R$ 6.800,00 |
| Equipamentos | R$ 8.125,00 | R$ 8.125,00 |
| **Total** | **R$ 27.795,64** | **R$ 23.036,44** |
| Horas de trabalho | 748,48 h | 346,96 h |
| Tipos de atividade | 6 manuais, 2 de sistema, 1 recebimento, 1 envio / passagem | 2 manuais, 4 de sistema, 2 automáticas, 2 recebimentos |
| Outros tipos | 2 | 2 |

A economia operacional ilustrativa é de **R$ 4.759,20/mês (17,1%)**, com 401,52 horas mensais liberadas. A conversão dessas horas em economia de caixa depende do uso da capacidade liberada. Implantação, treinamento e período de transição ficam fora da estimativa.

## Backups e relatório

`node scripts/gerar-modelo-cd-exemplo.ts` valida o backup pelo leitor do app e grava o mesmo conteúdo em `tests/fixtures/modelo-cd-exemplo.json` e `seeds/modelo-cd-exemplo.json`. A cópia em `seeds/` é local.

O roteiro `e2e/lote-bpmn-cd-exemplo.spec.ts` gera `.smoke/lote-bpmn-cd-exemplo/relatorio-cd-exemplo.pdf` e usa `pdftotext` para conferir os nomes na saída.
