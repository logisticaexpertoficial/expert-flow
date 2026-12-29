# Política de segurança

## Como reportar uma vulnerabilidade

**Nunca publique detalhes da falha** em issue, pull request ou discussão. Envie o relato de forma privada ao mantenedor (Adolpho Neto):

1. **Relato privado do GitHub:** aba *Security* → *Report a vulnerability* ([abrir relato privado](https://github.com/logisticaexpertoficial/expert-flow/security/advisories/new)).
2. **Se esse botão não aparecer ou o link não abrir o formulário** (o recurso pode não estar ativado): abra uma [issue com o modelo "Pedido de canal privado"](https://github.com/logisticaexpertoficial/expert-flow/issues/new?template=canal-privado.md), **sem nenhum detalhe da falha**. Ela serve só para o mantenedor combinar com você um canal privado.

No relato privado, inclua: o que acontece, passos para reproduzir, versão do app e o impacto que você enxerga. Não inclua dados reais de clientes.

Meta de resposta: confirmação em até 7 dias corridos.

## O que está no escopo

O app roda inteiro no navegador, sem backend nem login. Interessam principalmente:

- abertura de arquivos `.obp`, backups JSON e links `#p=` (validação, limites de tamanho, descompressão);
- vazamento de dados de cliente ou de custos (R$/h) em exportações e compartilhamentos;
- injeção de script (XSS) por textos importados;
- falhas na política de segurança de conteúdo (CSP) e nos cabeçalhos.

## O que o app já faz

- Dados somente em IndexedDB; nada é enviado a servidor, salvo o texto que a pessoa confirma ao usar a IA opcional. O link compartilhável leva os dados depois do `#`, que o navegador não envia.
- Limite de 20 MB para arquivos e para o resultado da descompressão (proteção contra "zip bomb"); textos importados limitados a 10.000 caracteres por campo.
- IA opcional: login com PKCE, chave fora do banco e dos backups, resposta tratada como dado não confiável.
- CSP restritiva (`default-src 'self'`, conexão externa só com `https://openrouter.ai`, sem frames, sem objetos) e cabeçalhos `nosniff`, `Referrer-Policy` e `X-Frame-Options`.
- Compartilhamento **sem valores em R$** por padrão: R$/h, mensalidades e custos são removidos dos dados exportados, não apenas ocultados.
- Auditoria de dependências de produção no CI e Dependabot.

## Limitações conhecidas

- A chave da IA fica no navegador: quem controla o computador ou uma extensão maliciosa pode lê-la. Use um limite de gasto no OpenRouter e desconecte em máquina compartilhada.
- O texto livre das premissas do fluxo é exportado como está: revise antes de compartilhar.
- Quem recebe um arquivo no modo completo tem acesso a todos os custos nele contidos.

## Versões suportadas

Apenas a versão mais recente recebe correções.
