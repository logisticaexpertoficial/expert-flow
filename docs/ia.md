# IA opcional no Rascunho

A IA **organiza texto**. Quem lê, desenha e calcula é o Expert Flow.

```
relato ──► ocultar dados ──► confirmação ──► OpenRouter ──► JSON ──► conferência ──► rascunho em texto ──► prévia ──► desenho
```

| Arquivo (`src/lib/ia/`) | Papel |
|---|---|
| `conexao.ts` | Login OAuth com PKCE e `state` obrigatório, ou chave própria conferida; guarda na sessão ou neste computador |
| `privacidade.ts` | Oculta valores, contatos e documentos; limite de envio |
| `cliente.ts` | Modelos, pedido e mensagens de erro |
| `organizar.ts` | Instrução, esquema da resposta, conferência e montagem do texto |
| `estado.ts` | Estado da conexão para a tela |

## Onde fica na tela

O botão **Conectar IA** do topo (`BotaoIA.tsx`) e o menu do celular abrem a janela de conexão (`ConectarIADialog.tsx`). Já conectada, a pessoa vai direto ao Rascunho. Os dois lugares usam o mesmo formulário (`ConexaoIA.tsx`).

## Decisões

- **A resposta é dado não confiável.** Vem em JSON com esquema, é validada e só vira texto no campo do Rascunho.
- **Número só entra com prova.** A IA cita o trecho do original; o app confere se o trecho existe e se contém o mesmo valor. Se não, descarta e pergunta.
- **O que a conferência não cobre:** um passo mal resumido, fora de ordem ou um número certo na atividade errada. Por isso a revisão na prévia é obrigatória.
- **Ocultação automática não é anonimização.** Nomes de clientes e pessoas não são reconhecidos; a tela avisa antes do envio.
- **Trocar de modelo:** edite `MODELOS` em `cliente.ts` e rode a avaliação. O modelo precisa aceitar `structured_outputs`.

## Medir a qualidade

```bash
OPENROUTER_API_KEY=... node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/avaliar-ia.ts
```

Usa 10 relatos fictícios (`tests/fixtures/ia/relatos.json`) e compara com o leitor sem IA. Meta para avançar: pelo menos 8 relatos com até 2 erros. Faz chamadas pagas na conta dona da chave.
