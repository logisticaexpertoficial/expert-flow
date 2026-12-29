# Backup e dados

Seus dados ficam **somente neste navegador**. Não há servidor nem cópia na nuvem: se os dados do navegador forem apagados, só um backup recupera o trabalho.

[Voltar ao README](../../README.md) · Relacionado: [Solução de problemas](solucao-de-problemas.md)

## Exportar um backup

- **Tudo:** abra a navegação, clique no seletor de cliente e em **Exportar tudo (JSON)**. O arquivo se chama `expert-flow-backup-AAAA-MM-DD.json`.
- **Um cliente:** no mesmo menu, use o ícone **Exportar backup deste cliente**. O arquivo se chama `expert-flow-<cliente>-AAAA-MM-DD.json`.
- **Pelo aviso:** quando aparecer a faixa de proteção dos dados, clique em **Exportar agora**.

Exporte ao fim de cada sessão de trabalho e guarde o arquivo fora do navegador, em um local de confiança. O backup contém nomes, custos e textos do cliente.

### O que o backup não leva

| Item | Como levar |
|---|---|
| Sua marca na capa e a aba **Meus modelos** | **Modelos por área** → **Meus modelos** → **Exportar pacote**; no destino, **Importar pacote**. |
| Modelo de relatório escolhido e ajustes de tela | Escolha de novo no destino. |
| Conexão com a IA | Conecte de novo. |

## Importar um backup

1. Clique no seletor de cliente → **Importar backup**.
2. Escolha o arquivo `.json` (até 20 MB).
3. Confira a lista de clientes e confirme.

Nada é apagado. Um cliente que já existe entra como cópia, com "(importado)" no nome. Backups de versões anteriores são convertidos na hora, inclusive os antigos `blueprint-*.json`: o app lê o conteúdo, não o nome do arquivo. Se o arquivo vier de uma versão mais nova do app, aparece um aviso.

## Separação por origem

O navegador separa os dados por **origem**: o endereço (`https` ou `http`), o domínio e a porta. Assim, `http://localhost:3456`, um endereço na rede local e `https://flow.logisticaexpert.com.br` têm dados independentes. O mesmo vale para outro navegador, outro perfil, outro aparelho ou uma janela anônima.

## Trocar de endereço, navegador ou computador

1. No endereço **antigo**: **Exportar tudo (JSON)** e, se usar marca ou modelos próprios, **Exportar pacote**.
2. No endereço **novo**: **Importar backup** e **Importar pacote**.
3. Confira clientes, fluxos e totais antes de apagar qualquer coisa no antigo.

## Resgate pela tela de erro

**"Não foi possível ler os dados salvos"** (nada é gravado enquanto ela aparece):

1. Clique primeiro em **Baixar dados brutos (.json)** e guarde o arquivo.
2. Depois, se quiser, **Abrir só o que está íntegro**. Os clientes inválidos ficam em quarentena, e o botão **Exportar quarentena** aparece no editor.
3. Com o trabalho aberto, exporte um backup normal.

**"Não foi possível exibir esta página":** clique em **Exportar dados brutos** antes de **Recarregar página**, ou tente **Tentar novamente**.

Os arquivos brutos servem para resgate e análise. Eles **não** são backups e o **Importar backup** não os aceita diretamente. Guarde-os e não limpe os dados do navegador. Se precisar de ajuda, não anexe o arquivo a uma issue pública.

## Avisos no topo do editor

- **"Dados alterados em outra aba":** esta aba parou de salvar. Se tiver algo só nela, clique em **Exportar esta aba** (`expert-flow-esta-aba.json`) e depois recarregue.
- **"Erro ao salvar! Exporte um backup.":** exporte imediatamente, antes de fechar a aba.

## Estrutura do arquivo

Veja [Formatos de arquivo](../formato-obp.md) e os JSON Schemas do [backup](../schema/backup.schema.json) e do [compartilhamento](../schema/compartilhamento.schema.json).
