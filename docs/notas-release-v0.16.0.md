# Expert Flow v0.16.0 — notas de release

Data: 29/12/2026. Versão `0.16.0`.

## Interface em português e em inglês

- A página inicial, o editor, o relatório, a visão compartilhada e a página 404 agora existem em português do Brasil e em inglês.
- O português continua sendo o padrão.
- Para trocar, use o seletor **PT | EN**:
  - na página inicial, no topo;
  - no editor, no fim da navegação lateral ou, no celular, no menu **Mais ações**;
  - no relatório e na visão compartilhada, na barra de cima. O seletor não sai na impressão nem no PDF.

## Como o idioma é escolhido

1. Vale a escolha feita no seletor, guardada só naquele navegador.
2. Sem escolha, um navegador configurado em inglês abre em inglês.
3. Nos demais casos, abre em português.

Visitar a página não grava nada: só o clique no seletor guarda a escolha.

## O que não muda com o idioma

- **Moeda:** os valores continuam em reais (R$), no formato brasileiro. Não há conversão.
- **Seus dados:** nomes de clientes, fluxos, atividades e observações aparecem como foram digitados.
- **Modelos prontos:** o cartão do modelo é traduzido, mas o processo criado a partir dele vem em português.
- **Rascunho a partir de texto e IA:** continuam feitos para textos em português.
- **Guias de uso:** seguem em português. O [README em inglês](../README.en.md) resume a ferramenta.

## Compatibilidade

- Nada muda no armazenamento, no formato dos arquivos nem nas fórmulas financeiras. Backups, links e arquivos `.obp` de versões anteriores continuam abrindo.
- Nenhuma dependência nova.
