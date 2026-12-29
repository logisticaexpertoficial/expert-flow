# Guia de estilo PT-BR

Padrão de redação da interface, do relatório e dos documentos. O significado de cada termo está no [GLOSSARY.md](../GLOSSARY.md); o visual, em [design-system.md](design-system.md).

## Tom e tratamento

- Trate quem lê por **você**. Não use "tu", "o usuário" nem "nós" na interface.
- Frases curtas, em voz ativa, com uma ideia cada. Diga o que acontece e o que fazer.
- Sem exagero ("incrível", "revolucionário") e sem culpar quem usa ("você errou").
- Só a primeira palavra do título ou do botão leva maiúscula, além de nomes próprios: "Modelos por área", não "Modelos Por Área".

## Termos fixos

| Use | Não use | Observação |
| --- | --- | --- |
| Atual × Proposto | Atual x Proposto, Atual vs Proposto, As-Is/To-Be | Sempre com o sinal `×` e espaço dos dois lados. "Atual" e "Proposto" com inicial maiúscula. |
| Fase | Raia | "Raia (swimlane)" aparece só na dica ⓘ do campo Fase. No código, o nome técnico continua `raia`. |
| Atividade | Etapa, tarefa, caixa | |
| Cartão | Card | O bloco da Atividade no desenho. |
| Desenho | Canvas | |
| Passagem | Handoff | Troca de responsável entre cargos. |
| Equipamento | Recurso | |
| Lista de verificação | Checklist | |
| Sem internet | Offline | |

## Termos em inglês

1. Se existe palavra comum em português, use-a. Em armazém: recebimento, armazenagem, reabastecimento, separação, embalagem e expedição.
2. Mantenha nomes próprios e siglas de uso geral: WMS, ERP, TMS, ASN, LPN, OpenRouter, GitHub, PDF, JSON, MIT.
3. Mantenha palavras já correntes em português: link, backup, login, logo, zoom, software.
4. Em documentos, o termo em inglês pode vir entre parênteses na primeira menção, quando ajuda a reconhecer o conceito: "separação (picking)". Na interface, não.

## Botões e links

- Comece com verbo no infinitivo e diga o resultado: "Criar cópia", "Exportar backup", "Abrir ferramenta".
- Evite "OK", "Sim" e "Clique aqui". Na confirmação, repita a ação: "Excluir", "Criar nova cópia".
- A mesma ação tem o mesmo nome em todas as telas.
- Botão só com ícone leva `aria-label` com a ação completa: "Excluir cargo Conferente".

## Mensagens

| Situação | Padrão | Exemplo |
| --- | --- | --- |
| Erro | O que não deu certo + o que fazer | "Não foi possível exportar os dados. Mantenha os dados deste navegador e tente novamente." |
| Sucesso | Resultado no particípio, sem exclamação | "Link copiado" |
| Exclusão | Pergunta com o nome do item + consequência | "Excluir o modelo “Recebimento”? Fluxos já criados a partir dele não mudam." |
| Tela vazia | O que falta + próximo passo | "Nenhum modelo seu ainda. Salve um fluxo pronto para reutilizar." |
| Em andamento | Gerúndio com reticências | "Abrindo compartilhamento…" |

## Números, datas e sinais

- Moeda e milhar no padrão brasileiro: `R$ 2.689,98`. Período com barra: `R$ 2.689,98/mês`, `R$/h`.
- Data: `29/12/2026`.
- Economia usa ↓ e aumento usa ↑, sem prefixo − ou +.
- Use `→` para sequência, `·` para separar informações curtas e `…` como um só caractere.
