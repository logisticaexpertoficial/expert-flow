# Formatos de arquivo

Todos são JSON. Limite de entrada: 20 MB por arquivo (e 20 MB após descompressão de link).

JSON Schemas (Draft 2020-12): [backup](schema/backup.schema.json) e [compartilhamento](schema/compartilhamento.schema.json), com exemplos de [backup](schema/exemplos/backup-v3-exemplo.json) e de [`.obp`](schema/exemplos/compartilhamento-v3-exemplo.obp.json).

## Backup (`expert-flow-backup-AAAA-MM-DD.json`)

```
{ "app": "ops-blueprint-br", "versao": 3, "appVersao": "0.14.1",
  "escopo": "tudo" | "cliente", "exportadoEm": "ISO-8601", "clientes": [ Cliente ] }
```

`versao` é a versão do formato dos dados; `appVersao` é a versão do app que exportou. O backup leva só os clientes: marca e modelos próprios vão no pacote do consultor. Com `escopo: "cliente"`, o nome do arquivo é `expert-flow-<cliente>-AAAA-MM-DD.json`.

Compatibilidade: backups antigos `blueprint-*.json` continuam abrindo. A importação lê o conteúdo, não o nome, e o campo `"app"` segue `ops-blueprint-br`.

Importa backups da v0.3, da v0.2 (migrados na hora) e o formato antigo `{ nodes, edges }` da v0.1. Backup de versão mais nova que o app mostra aviso. Conflito de cliente gera cópia com referências remapeadas, sem sobrescrever.

## Compartilhamento (`.obp` e link)

```
{ "app": "ops-blueprint-br", "tipo": "compartilhamento", "versao": 3,
  "geradoEm": "ISO-8601", "fluxoId": "...", "cliente": Cliente,
  "consultor"?: Marca, "leve"?: true, "semCustos"?: true }
```

- `cliente` contém **só** o fluxo pedido, os subprocessos que ele referencia e os cargos, sistemas e recursos usados.
- `consultor`: marca mostrada na capa, quando preenchida.
- `leve: true`: sem logos, para caber em um link curto.
- `semCustos: true`: **R$/h dos cargos e manual das atividades, mensalidade e custo por uso dos sistemas, custo/hora, custo mensal e horas de referência dos recursos e o investimento único do fluxo foram removidos dos dados** (não apenas ocultados). Na leitura, o app reaplica a remoção, então um arquivo adulterado nunca exibe R$. Tempos, frequências, modos e relações continuam.
- O texto livre (premissas, notas) não é filtrado.

### Link

`/compartilhar#p=<base64url(deflate-raw(JSON))>`. Os dados vão depois do `#`, que o navegador não envia ao servidor. Acima de ~8.000 caracteres, apps de mensagem costumam cortar o link: use o `.obp`.

### Abertura

A página `/compartilhar` é somente leitura, não importa o store nem o IndexedDB e não grava nada no navegador de quem abre.
