# Solução de problemas

[Voltar ao README](../../README.md) · Relacionado: [Backup e dados](backup-e-dados.md)

## No celular, a página parece antiga

O navegador pode manter aberta uma aba carregada antes de uma atualização. Feche a aba e abra o endereço de novo (ou recarregue a página). **Não** limpe os "dados do site": isso apaga o seu trabalho.

## Meus dados "sumiram"

Os dados são separados por navegador e por origem (`http` ou `https`, domínio e porta). Confira:

- o endereço é exatamente o mesmo de antes?
- é o mesmo navegador, perfil e aparelho?
- não é uma janela anônima?

Se o trabalho estiver no endereço antigo, abra-o lá, use **Exportar tudo (JSON)** e depois **Importar backup** no novo. Se os dados do navegador foram apagados, só um backup recupera. Confira também se o cliente certo está escolhido no seletor de cliente.

## O link chegou cortado

Aplicativos de mensagem e e-mail podem cortar links longos. A página mostra **"Não foi possível abrir"**, com o aviso de link corrompido ou incompleto. Peça o arquivo: **Entregar** → **Baixar .obp**. Quem recebe abre `/compartilhar` e clica em **Abrir arquivo .obp**.

## "Arquivo acima do limite de 20 MB"

Backup, `.obp` e pacote de modelos aceitam até 20 MB. Para reduzir:

- exporte um cliente por vez (**Exportar backup deste cliente**);
- remova logos grandes em **Sistemas** (**Remover logo**).

## A IA (OpenRouter) não conecta

A IA é opcional: o resto do app funciona sem ela.

| Mensagem ou sintoma | O que fazer |
|---|---|
| "Cole a chave inteira do OpenRouter" | A chave começa com `sk-or-`. Copie-a por completo em **Já tenho uma chave de API** → **Usar chave**. |
| "O OpenRouter recusou esta chave" | Confira no OpenRouter se ela está ativa. |
| "Não foi possível falar com o OpenRouter" | Confira a internet, bloqueadores e a rede da empresa. |
| Conta sem crédito | Adicione crédito em openrouter.ai. |
| "Muitos pedidos em pouco tempo" | Espere um minuto. |
| A conexão "some" ao fechar a aba | É o padrão. Marque **Lembrar neste aparelho** ao conectar, apenas em aparelho seu. |

Para conectar: **Conectar IA** no topo (no celular, **IA**). Quem hospeda o app precisa permitir `https://openrouter.ai` na política de segurança (veja [Produção](../producao.md)).

## Não foi possível ler os dados salvos

Não limpe o navegador. Siga o [resgate pela tela de erro](backup-e-dados.md#resgate-pela-tela-de-erro).
