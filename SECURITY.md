# Política de segurança

## Como reportar uma vulnerabilidade

**Não abra issue pública.** Envie o relato de forma privada ao mantenedor (Adolpho Neto):

- pelo recurso **Security Advisories** do GitHub (aba *Security* → *Report a vulnerability*), quando o repositório estiver publicado; ou
- diretamente ao mantenedor, pelo canal combinado, até o repositório ser publicado.

Inclua: o que acontece, passos para reproduzir, versão do app e o impacto que você enxerga. Não inclua dados reais de clientes.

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
