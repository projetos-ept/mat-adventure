// Cada instalação usa sua própria pasta. A Main pode estar na pasta pai.
const base = self.registration.scope
const prefixo = 'mat-rpg-js:' + base + ':'
const versao = '3d2678f629127bcf-906fec86a222b94c'
const nome = prefixo + versao
const endereco = caminho => new URL(caminho, base).href
const entrada = endereco('index.html')
const recursos = [
 'index.html', 'manifest.webmanifest?v=217248693e0976fa',
 'icone-192.png', 'icone-512.png', 'index.png',
 'index.audio.worklet.js', 'index.audio.position.worklet.js',
 'index.js?v=e6e01f4dd0175ec3', 'index.wasm.bin?v=ff249a1a801983bb', 'index.pck.bin?v=906fec86a222b94c'
].map(endereco)
const permitidos = new Set(recursos)

async function guardar(cache, urls) {
 // Só reutilizar o cache HTTP sem revalidar se a URL incorpora a versão.
 await cache.addAll(urls.map(url => new Request(url, {
  cache: url.includes('?v=') ? 'default' : 'no-cache', credentials: 'same-origin', redirect: 'error'
 })))
 if (urls.includes(entrada)) {
  const html = await (await cache.match(entrada)).text()
  if (!html.includes('data-alt-versao="' + versao + '"')) {
   await cache.delete(entrada)
   throw new Error('Página e pacote de versões diferentes.')
  }
 }
}

self.addEventListener('install', evento => {
 evento.waitUntil((async () => {
  try {
   await guardar(await caches.open(nome), recursos)
  } catch (erro) {
   await caches.delete(nome)
   throw erro
  }
 })())
})

// Nunca interromper partidas. A ativação aguarda a saída da versão anterior.
self.addEventListener('activate', evento => {
 evento.waitUntil((async () => {
  const chaves = await caches.keys()
  await Promise.all(chaves.filter(k => k.startsWith(prefixo) && k !== nome).map(k => caches.delete(k)))
  await self.clients.claim()
 })())
})

// A capa confirma esta versão e seus arquivos. Um registro da Main também
// pode controlar a página durante a primeira visita, antes da ativação da Alt.
self.addEventListener('message', evento => {
 if (evento.data?.tipo !== 'offline-alt' || !evento.ports[0]) return
 evento.waitUntil((async () => {
  let pronto = false
  try {
   if (evento.data.versao === versao) {
    const cache = await caches.open(nome)
    const presentes = new Set((await cache.keys()).map(p => p.url))
    const faltam = recursos.filter(url => !presentes.has(url))
    if (faltam.length) await guardar(cache, faltam)
    pronto = true
   }
  } finally {
   evento.ports[0].postMessage(pronto)
  }
 })())
})

self.addEventListener('fetch', evento => {
 const pedido = evento.request
 if (pedido.method !== 'GET' || pedido.headers.has('range')) return
 let chave = pedido.url
 if (pedido.mode === 'navigate') {
  const pagina = new URL(chave)
  pagina.search = ''
  pagina.hash = ''
  if (pagina.href === base || pagina.href === entrada) chave = entrada
 }
 if (!permitidos.has(chave)) return
 evento.respondWith((async () => {
  const cache = await caches.open(nome)
  return (await cache.match(chave)) || fetch(pedido)
 })())
})
