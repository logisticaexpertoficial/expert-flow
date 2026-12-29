# Design System — Expert Flow

Regras curtas para manter a interface consistente, em todas as rotas (`/`, `/app`, `/relatorio` e `/compartilhar`). Nada aqui altera fórmulas financeiras.

## Tipografia
| Token | Tamanho | Uso |
|---|---|---|
| `text-micro` | 11 px | Rótulos auxiliares e selos. É o piso: nada abaixo disso. |
| `text-xs` | 12 px | Texto secundário, legendas. |
| `text-sm` | 14 px | Texto de formulário e corpo da interface. |
| `text-base`/`text-lg`+ | 16 px+ | Títulos de painel e números de destaque. |

Exceção documentada: o canvas calcula o tamanho do texto pelo zoom (`fonteDistante`, em `src/lib/lod.ts`).

## Cor
- **Interface:** família `gray` (nunca `slate`). Texto: `gray-900` título, `gray-700` corpo, `gray-600` secundário, `gray-500` só sobre fundo branco.
- **Relatório impresso:** família `slate`, de propósito (aparência de documento).
- **Ação/seleção:** `blue-600/700` (texto `blue-700`). **Atenção:** `amber-700/800`. **Erro/exclusão:** `red-700`. **Economia:** `emerald-700`.
- **Contraste mínimo 4,5:1.** `gray-500`, `slate-500` e `red-600` ficam abaixo disso sobre `gray-100`, `blue-50` e `red-50`: nesses fundos use `gray-600` / `red-700`.
- `gray-300`/`gray-400` só em ícones decorativos com `aria-hidden`, nunca em texto.

## Regra financeira (UX-13)
↓ verde = economia, ↑ vermelho = aumento, sem prefixo − ou +.

## Forma
- Raio: `rounded` (4 px) em botões de ícone e selos pequenos, `rounded-md` (6 px) em botões e campos, `rounded-lg`/`rounded-xl` em cartões e janelas, `rounded-full` em pílulas e pontos.
- Sombra: `shadow-sm` em cartões; `shadow-lg` em menus, popovers e painéis flutuantes; `shadow-2xl` em modais e painéis laterais. Nada de `shadow-md` nem `shadow-xl`.

## Tabelas
- Todo `<th>` de coluna leva `scope="col"`; célula de cabeçalho vazia leva um rótulo `sr-only` (ex.: "Ações").
- Toda `<table>` tem nome acessível (`aria-label`).
- Colunas numéricas: cabeçalho e células com `text-right tabular-nums`.

## Estados de interação
Foco visível sempre (`ring-2 ring-blue-500` nos controles; anel azul nos cards do canvas). Hover não pode piorar o contraste.
