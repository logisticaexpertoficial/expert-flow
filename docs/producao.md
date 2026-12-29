# Produção

## Publicação atual: site estático na Vercel

O Expert Flow é publicado como site estático na Vercel, em https://flow.logisticaexpert.com.br. O `vercel.json` da raiz define:

- build `NEXT_OUTPUT=export npm run build`, com saída em `out/`;
- rotas limpas (`cleanUrls`): `/`, `/app`, `/relatorio` e `/compartilhar`;
- cabeçalhos de segurança: CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` e `X-Frame-Options: DENY`.

A CSP limita conexões à própria origem e a `https://openrouter.ai` (IA opcional).

IndexedDB é por origem (esquema, host e porta). Trocar de domínio não transfere os dados: exporte o backup na origem antiga e importe na nova (ver [Backup e dados](guias/backup-e-dados.md)).

Antes de publicar, valide a revisão com `npm ci`, `npm run verificar` e build/e2e. Depois, confira cabeçalhos e a abertura das quatro rotas pela origem HTTPS.

## Cache do service worker

`public/sw.js` permite abrir o app sem internet:

- páginas: rede primeiro (network-first); o cache só entra quando a rede falha;
- `/_next/static/`: cache primeiro (cache-first), porque o nome do arquivo muda quando o conteúdo muda;
- registro com `updateViaCache: "none"`: o navegador não usa o cache HTTP ao procurar uma versão nova do `sw.js`.

A versão nova só assume depois do clique em **Atualizar**. A cada publicação, mude `CACHE_VERSAO` em `public/sw.js`.

## Outro servidor estático

Gere o site com `NEXT_OUTPUT=export npm run build` e envie o conteúdo de `out/` para a pasta pública do host. Como o Next não aplica `headers()` no export estático, coloque um `.htaccess` na raiz publicada com os mesmos cabeçalhos: CSP de produção (`default-src 'self'; img-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://openrouter.ai; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` e `X-Frame-Options: DENY`. Inclua regras de reescrita para que `/app`, `/relatorio` e `/compartilhar` abram os arquivos gerados, cache longo para `/_next/static/` e `no-cache` para os `.html`. O link de compartilhamento leva o pacote no fragmento da URL (`#p=...`), que não é enviado ao servidor.

## Entradas e compartilhamento

Backup, .obp e pacote do consultor aceitam até 20 MiB (20 × 1024 × 1024 bytes, chamado 20 MB na UI), inclusive. A seleção recusa arquivos maiores antes de ler o conteúdo; os leitores também verificam o tamanho UTF-8.

Textos livres nome/label/rotulo/notas/premissas/descricao/observacoes/contato/empresa têm limite geral de 10.000 caracteres UTF-16 por campo importado. Limites específicos existentes (marca de 120 e tipos de recurso) continuam valendo. Identificadores, referências, imagens e campos estruturais não recebem o corte geral. A normalização ocorre apenas na importação; abrir dados locais não aplica esse novo corte. A tela avisa sobre textos locais acima do limite e os preserva. Campos de edição principais usam maxLength; abrir um campo não altera seu valor salvo. Exporte antes de editar textos antigos grandes.

Por padrão, o link e o `.obp` saem sem valores em R$ (R$/h, mensalidades e custos são removidos dos dados). No modo completo, escolhido na hora, os custos e taxas vão junto. Em qualquer modo o link não expira, fica no histórico do navegador e pode ser repassado por quem o recebe; não há revogação central.

## Histórico: implantação com Node atrás de proxy reverso

Esta seção registra a orientação anterior à publicação estática. **Não descreve a publicação atual**; vale apenas para quem hospedar o app com `npm start`.

Use uma única origem estável HTTPS, com domínio e certificado TLS no proxy reverso da infraestrutura homologada. O endereço deve ser definido e revisado pelo responsável da infraestrutura antes da publicação. Encaminhe o tráfego ao Next em loopback, sem expor sua porta diretamente à internet.

Na implantação, fixe e documente a porta interna no serviço e no upstream do proxy; o script start do repositório usa 3456. O proxy deve preservar Host e informar X-Forwarded-Proto=https.

IndexedDB é por origem (esquema, host e porta). Trocar HTTP por HTTPS, domínio ou porta não transfere os dados: antes da mudança, exporte backup na origem antiga e importe na nova. Preserve o navegador e os dados antigos até conferir a importação. Os dados são locais, não são sincronizados pelo servidor.

Para atualizar: exporte backup; valide a revisão com `npm ci`, `npm run verificar` e build/e2e; prepare o novo build em diretório de versão separado; atualize o serviço para esse diretório e reinicie; confira cabeçalhos e abertura do app pela origem HTTPS. Guarde o build anterior para retorno. Não limpe IndexedDB nem dados do navegador na atualização ou recuperação.

### Cabeçalhos no modo Node

O Next envia CSP em todas as rotas, nosniff, Referrer-Policy strict-origin-when-cross-origin, X-Frame-Options DENY e frame-ancestors none; poweredByHeader está desativado. O proxy deve preservar esses cabeçalhos.

A CSP limita conexões à própria origem e a `https://openrouter.ai`, e imagens a self/data/blob. script-src precisa de unsafe-inline para os scripts de hidratação/RSC do App Router Next 15 nas páginas pré-renderizadas. style-src precisa de unsafe-inline para estilos dinâmicos de posição, tamanho e transformação do React Flow e estilos React. Não há unsafe-eval em produção. Uma política por nonce exigiria mudar a renderização/entrega e deve ser avaliada separadamente. Em desenvolvimento somente, são permitidos unsafe-eval e conexões ws/wss para o Next dev e HMR.

### Avaliação da exportação estática

output: 'export' permitiria servir artefatos sem processo Node, simplificando hospedagem e reduzindo superfície de servidor. Porém headers() não seria aplicado pelo Next; o proxy teria de manter a CSP e demais cabeçalhos. Também exige validar rotas, assets, atualização e compatibilidade futura com recursos de servidor. Na época, a recomendação foi medir build, tamanho, abertura e suíte completa antes de decidir, mantendo o modo Node; depois o export estático passou a ser o publicado.
