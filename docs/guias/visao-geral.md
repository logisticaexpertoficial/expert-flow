# Visão geral

O Expert Flow, da LogisticaExpert, serve para desenhar um processo, calcular quanto ele custa por mês e comparar o jeito **Atual** com o **Proposto**. Funciona no navegador, sem cadastro nem login.

[Voltar ao README](../../README.md) · Próximo: [Primeiros passos](primeiros-passos.md)

## Conceitos

A organização é **Cliente > Fluxo > Fase > Atividade**.

| Conceito | O que é |
|---|---|
| **Cliente** | A empresa analisada. Tem os próprios cadastros (**Gente**, **Equipamentos**, **Sistemas**) e os próprios fluxos. |
| **Fluxo** | Um processo do cliente, como Recebimento ou Expedição. |
| **Fase** | Uma faixa que agrupa atividades e soma o custo delas. É opcional. |
| **Atividade** | Trabalho feito por pessoa, sistema ou ambos. É o que tem custo, com **Tempo (min)** e **Vezes / mês**. |

No desenho há também **Início**, **Fim**, **Decisão** e **Subprocesso** (que aponta para outro fluxo do mesmo cliente).

### Atual × Proposto

- **Atual** é o processo como ele acontece hoje.
- **Proposto** é uma cópia do Atual que você altera para mostrar a melhoria. Criar ou editar o Proposto não muda o Atual.
- A tela **Atual × Proposto** mostra economia ou aumento de custo, horas e a diferença por atividade.
- O Proposto tem um estado: **Rascunho**, **Em validação** ou **Aprovado**.

## As 4 rotas

| Rota | Para que serve |
|---|---|
| `/` | Página inicial: apresenta a ferramenta e leva ao editor. |
| `/app` | Editor: clientes, cadastros, desenho, tabela e comparação. |
| `/relatorio` | Relatório para imprimir ou salvar em PDF. Abre a partir do editor, com os dados do mesmo navegador. |
| `/compartilhar` | Visão somente leitura de um link ou arquivo `.obp`. Não grava nada no navegador de quem abre. |

### Atalhos de entrada

- `/app?modelo=<id>` abre um modelo pronto como cliente de exemplo. Se já houver uma cópia desse modelo nunca editada, ela é reaberta.
- `/app?novo=1` abre um cliente em branco.

Nenhum dos atalhos apaga nem altera o que você já salvou.

| `<id>` | Modelo |
|---|---|
| `recebimento` | Recebimento |
| `armazenagem` | Armazenagem |
| `picking` | Separação de pedidos |
| `inventario` | Inventário cíclico |
| `expedicao` | Expedição |
| `armazem` | Modelo de referência de armazém (9 fluxos) |
| `devolucoes` | Devoluções (logística reversa) |
| `pcp` | PCP, do plano à ordem de produção |
| `cd-exemplo` | CD Exemplo: recebimento e armazenagem |

## Onde ficam os dados

Só no seu navegador. Antes de começar um trabalho real, leia [Backup e dados](backup-e-dados.md).
