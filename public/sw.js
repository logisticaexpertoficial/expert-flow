// Service worker do Expert Flow, escrito à mão (sem biblioteca).
// - Páginas: rede primeiro; o cache só entra quando a rede falha. Com internet, vale sempre a versão publicada.
// - /_next/static/ (nome com hash, conteúdo imutável): cache primeiro.
// - Outras origens (inclusive a IA opcional), outros métodos e outras rotas: não são interceptados.
// - Os dados do usuário ficam no IndexedDB. Este arquivo nunca lê nem grava esses dados.
// Mudar CACHE_VERSAO a cada versão publicada: é o que faz o navegador oferecer "Nova versão disponível".
const CACHE_VERSAO = "expert-flow-v0.14.2";

const PAGINAS = ["/", "/app", "/relatorio", "/compartilhar"];
const ARQUIVOS = [
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-512-maskable.png",
  "/marca/logo-le-oficial.png",
];
const ESTATICOS = "/_next/static/";

/** "/app/", "/app.html" e "/app?x=1" são a mesma página; o fragmento (#p=...) nunca entra na chave. */
function caminhoDaPagina(url) {
  const caminho = url.pathname.replace(/\.html$/, "").replace(/\/+$/, "").replace(/^\/index$/, "");
  return caminho || "/";
}

/** O navegador recusa resposta redirecionada numa navegação: guarda uma cópia sem essa marca. */
async function semRedirecionamento(resposta) {
  if (!resposta.redirected) return resposta;
  return new Response(await resposta.blob(), { status: resposta.status, headers: resposta.headers });
}

async function guardarEstatico(cache, caminho) {
  const salvo = await cache.match(caminho);
  if (salvo) return salvo;
  const resposta = await fetch(caminho);
  if (!resposta.ok) throw new Error(`Falha ao guardar ${caminho}: ${resposta.status}`);
  await cache.put(caminho, resposta.clone());
  return resposta;
}

/**
 * Guarda a página e o que ela precisa para abrir sem internet. O HTML entra por último,
 * para nunca haver no cache uma página cujos scripts ainda não foram guardados.
 */
async function guardarPagina(cache, caminho, resposta) {
  const pagina = await semRedirecionamento(resposta);
  const html = await pagina.clone().text();
  const essenciais = new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+/g) ?? []);
  const extras = new Set();
  await Promise.all([...essenciais].map(async (arquivo) => {
    const conteudo = await guardarEstatico(cache, arquivo);
    if (/\.css$/.test(arquivo)) {
      // Fontes: só o alfabeto latino, o único usado na interface.
      for (const [fonte] of (await conteudo.clone().text()).matchAll(/\/_next\/static\/media\/[^"')\s]*-latin-wght[^"')\s]*/g)) extras.add(fonte);
    } else if (/\/webpack-[^/]*\.js$/.test(arquivo)) {
      // Telas abertas sob demanda (painéis e janelas) não aparecem no HTML: a lista está no carregador do webpack.
      const codigo = await conteudo.clone().text();
      for (const [parte] of codigo.matchAll(/static\/chunks\/[\w-]+\.js/g)) extras.add(`/_next/${parte}`);
      for (const [, id, hash] of codigo.matchAll(/(\d+):"([0-9a-f]{16})"/g)) extras.add(`${ESTATICOS}chunks/${id}.${hash}.js`);
    }
  }));
  // Extras são melhor esforço: a falta de um deles não impede a página de abrir.
  await Promise.allSettled([...extras].map((arquivo) => guardarEstatico(cache, arquivo)));
  await cache.put(caminho, pagina);
}

self.addEventListener("install", (evento) => {
  // Sem skipWaiting aqui: a versão nova espera o usuário clicar em "Atualizar".
  evento.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSAO);
    await Promise.all(PAGINAS.map(async (caminho) => {
      const resposta = await fetch(caminho, { cache: "no-cache" });
      if (!resposta.ok) throw new Error(`Falha ao guardar ${caminho}: ${resposta.status}`);
      await guardarPagina(cache, caminho, resposta);
    }));
    await Promise.allSettled(ARQUIVOS.map(async (caminho) => {
      const resposta = await fetch(caminho, { cache: "no-cache" });
      if (resposta.ok) await cache.put(caminho, resposta);
    }));
  })());
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil((async () => {
    for (const cacheName of await caches.keys()) {
      if (cacheName !== CACHE_VERSAO) await caches.delete(cacheName);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("message", (evento) => {
  if (evento.data?.type === "SKIP_WAITING") evento.waitUntil(self.skipWaiting());
});

/** Rede primeiro; sem rede, a última cópia guardada. */
async function redePrimeiro(evento, chave, guardar) {
  try {
    const resposta = await fetch(evento.request);
    if (resposta.ok) {
      const copia = resposta.clone();
      evento.waitUntil(caches.open(CACHE_VERSAO).then((cache) => guardar(cache, chave, copia)).catch(() => undefined));
    }
    return resposta;
  } catch (erro) {
    const salva = await (await caches.open(CACHE_VERSAO)).match(chave);
    if (salva) return salva;
    throw erro;
  }
}

async function cachePrimeiro(evento, chave) {
  const cache = await caches.open(CACHE_VERSAO);
  const salva = await cache.match(chave);
  if (salva) return salva;
  const resposta = await fetch(evento.request);
  // Sem espaço para guardar, a página continua funcionando pela rede.
  if (resposta.ok) evento.waitUntil(cache.put(chave, resposta.clone()).catch(() => undefined));
  return resposta;
}

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    if (url.pathname.endsWith(".txt")) {
      // No site estático, quando a busca dos dados da rota falha, o Next navega para "/app.txt": volta para "/app".
      const destino = caminhoDaPagina(new URL(url.pathname.slice(0, -4), url));
      if (PAGINAS.includes(destino)) evento.respondWith(Response.redirect(destino + url.search));
      return;
    }
    const pagina = caminhoDaPagina(url);
    if (PAGINAS.includes(pagina)) evento.respondWith(redePrimeiro(evento, pagina, guardarPagina));
  } else if (url.pathname.startsWith(ESTATICOS)) {
    evento.respondWith(cachePrimeiro(evento, url.pathname));
  } else if (ARQUIVOS.includes(url.pathname)) {
    evento.respondWith(redePrimeiro(evento, url.pathname, (cache, chave, copia) => cache.put(chave, copia)));
  }
});
