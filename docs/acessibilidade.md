# Acessibilidade — checklist WCAG 2.2 AA

Data: 29/12/2026 · Versão base: 0.13.0 · Rotas: `/`, `/app`, `/relatorio`, `/compartilhar`

## Como ler

- **[A]** coberto por teste automatizado em `e2e/acessibilidade.spec.ts`.
- **[M]** medido uma vez, por script temporário no navegador, em 29/12/2026. Refazer à mão depois de mudanças na tela.
- **[ ]** conferir à mão. Ainda **não foi verificado**.

Nenhum leitor de tela real (NVDA, VoiceOver, TalkBack) foi usado até esta data, e não houve auditoria com ferramenta externa. Este documento não é uma declaração de conformidade.

```
PORTA_E2E=3465 npx playwright test e2e/acessibilidade.spec.ts
```

(o build de teste precisa estar atualizado: `npm run test:e2e` faz o build antes.)

## Todas as rotas

- [A] `<html lang="pt-BR">`.
- [A] "Pular para o conteúdo" é o primeiro item do `Tab`, aparece ao receber foco e leva ao `<main id="conteudo-principal">` sem alterar a URL (em `/compartilhar` os dados ficam no `#`).
- [A] Um `h1` por tela, sem saltos de nível (estado inicial de cada rota).
- [A] Comparativo: `h2` no editor e `h3` no relatório. [ ] Na prévia de Modelos também usa `h3` (sem teste).
- [A] Imagens com `alt`; botões, links e campos visíveis com nome acessível.
- [A] Contraste do texto em HTML: 4,5:1 (3:1 no texto grande).
- [A] `prefers-reduced-motion` zera animações e transições de CSS.
- [M] Sem rolagem horizontal da página em 720 px (equivale a zoom de 200% numa tela de 1440 px) e em 320 px.
- [ ] Zoom de 200% pelo navegador: nada cortado, sobreposto ou inalcançável (inclui painéis e diálogos).
- [ ] Espaçamento de texto aumentado (1.4.12) sem perda de conteúdo.
- [ ] Contraste de ícones, bordas de campos, anéis de foco e do desenho em SVG (3:1, critério 1.4.11).
- [ ] Modo de alto contraste do sistema.
- [ ] Alvos de toque de 24 × 24 px no mínimo (há regra em `globals.css` para botões; conferir links e caixas de marcar).

## `/` — página inicial

Ordem do Tab [M]: Pular → logo → Como funciona → Modelos → Privacidade → GitHub → Abrir ferramenta → ações do topo → modelos → ações finais → rodapé.

- [M] Indicador de foco presente nas primeiras 24 paradas.
- [ ] Âncoras do cabeçalho: o título de destino não fica escondido sob o cabeçalho fixo (2.4.11).
- [ ] Prévia ilustrativa do topo: o leitor de tela não repete conteúdo sem sentido.

## `/app` — editor

Ordem do Tab [M]: Pular → navegação (se aberta, vem antes) → barra do topo (menu, cliente, cadastros, cenário, ações) → avisos → paleta → desenho → painel lateral. Depois de "Pular", o foco continua a partir do conteúdo principal.

- [M] Indicador de foco presente nas primeiras 24 paradas.
- [ ] Tabela, Comparativo, cadastros (Gente, Equipamentos, Sistemas) e Visão do cliente: ordem de Tab lógica.
- [M] Nomes, títulos e contraste conferidos em: Tabela, Comparativo, busca de comandos, cadastros, Entregar, atividade selecionada, painel do fluxo, navegação e Modelos (1440 px e 390 px) e Visão do cliente (só 1440 px). No celular, com a navegação aberta, o conteúdo atrás fica inerte, inclusive o `h1`.

### Diálogos e caixas

| Caixa | Foco entra | Tab preso | Esc fecha | Foco volta |
|---|---|---|---|---|
| Confirmação / nome | sim | sim | sim | sim |
| Modelos, Rascunho, Criar proposto, Conectar IA, Busca (Ctrl+K) | sim | sim | sim | sim |
| Cadastros (painel lateral) | sim | não (não é modal) | sim | sim |
| Entregar ao cliente [A] | sim | não (não é modal) | sim | sim |
| Menu "Mais ações" do celular [A] | por Tab | não | sim | sim |
| Menus "⋯" | no 1º item | não | sim | sim |
| Navegação no celular [A] | sim | conteúdo atrás fica inerte | sim | sim |
| Detalhes de custo (folha do celular) | sim | não | sim | sim |
| Edição rápida no card | sim | não | sim | volta ao card |

- [ ] Conferir à mão as linhas sem [A]: a tabela descreve o que o código faz, não um teste.

### Teclado no desenho

| Ação | Teclas |
|---|---|
| Percorrer atividades e conexões | `Tab` / `Shift+Tab` |
| Selecionar e abrir o painel [A] | `Enter` |
| Fechar o painel da atividade [A] | botão "Fechar painel" (o foco volta ao desenho) |
| Desmarcar o card no desenho (o painel continua aberto) | `Esc` no card |
| Mover o card selecionado [A] | setas (`Shift` = passo maior) |
| Excluir [A] | `Delete` ou `Backspace` |
| Desfazer [A] / refazer | `Ctrl+Z` / `Ctrl+Shift+Z` |
| Copiar, colar, duplicar, selecionar tudo | `Ctrl+C`, `Ctrl+V`, `Ctrl+D`, `Ctrl+A` |
| Conectar elementos | `C`, depois `Enter` na origem e no destino; `Esc` cancela |
| Buscar atividade ou comando | `Ctrl+K` |
| Navegação / painel | `[` / `]` |

- [ ] Ligar dois elementos só pelo teclado, do começo ao fim.
- [ ] Criar, redimensionar e mover fases sem mouse. A alça de redimensionar é só de arrastar (2.5.7): conferir se há alternativa suficiente.
- [ ] Arrastar o desenho e os cards tem alternativa de clique único (2.5.7).

### Notas de leitor de tela

A região `aria-live="polite"` (`AnunciosCanvas`) anuncia:

- "Selecionado: Atividade …" e "Seleção removida" [A]
- "Adicionado: …", "Removido: …", "Movido: …" [A]
- "Cenário Proposto aberto" / "Cenário Atual aberto" [A]
- "Visão: Tabela / Desenho / Atual × Proposto"

Cada conexão tem o nome acessível "Conexão de … para …", lido ao receber foco [A].

As instruções do React Flow foram traduzidas e o aviso de movimento dele (em inglês) foi silenciado.

- [ ] Ouvir com NVDA + Firefox/Chrome e com VoiceOver ou TalkBack no celular.
- [ ] No modo de navegação virtual do leitor, confirmar que as setas chegam ao card (pode exigir modo de foco).

## `/relatorio`

Ordem do Tab [M]: Pular → Voltar → Imprimir → modelos → seções (no Personalizado) → pendências → marca → ações dos desenhos → links do texto.

- [A] Sem a seção "Capa", o relatório mantém um `h1`.
- [M] A tabela do quadro executivo rola dentro da própria caixa em telas estreitas.
- [ ] O grupo "Modelo do relatório" é um `radiogroup` de botões: cada um é uma parada de Tab e as setas não trocam a opção. Conferir se o leitor de tela anuncia o marcado.
- [ ] Desenhos em SVG: o texto alternativo basta para entender o fluxo (a tabela de atividades é a alternativa).
- [ ] PDF gerado: ordem de leitura e marcação dependem do navegador.

## `/compartilhar`

Ordem do Tab [M]: Pular → Abrir outro arquivo → Imprimir → ações e zoom de cada desenho → links do texto.

- [A] Estados com e sem dados, e a visão sem valores em R$ (desktop e celular).
- [ ] Mensagem de erro de arquivo ou link inválido é anunciada (hoje não usa `role="alert"`).
- [A] Visor do desenho: recebe foco, mostra o anel e desloca com as setas (`Shift` = passo maior), com e sem valores em R$. "Ajustar" volta a mostrar tudo.
- [ ] Botões de zoom: o nome acessível é só "-" e "+" (o `title` explica).
- [ ] Ouvir o visor com leitor de tela: no modo de navegação virtual as setas podem exigir modo de foco.

## Pendências conhecidas

1. **Menus com `role="menu"`** funcionam com `Tab`, mas não com as setas do padrão ARIA.
2. **Espaço** sobre um card também ativa o modo de arrastar o desenho; para abrir o painel, use `Enter`.
