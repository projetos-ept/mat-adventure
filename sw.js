// Tudo é relativo à pasta do jogo, inclusive em /mat-adventure/ no Pages.
const base = self.registration.scope
const prefixo = 'aventura-matematica:' + base + ':'
const pacote = '833063281b2bf273'
const nome = prefixo + '481e9f7890f0e08a-' + pacote
const endereco = caminho => new URL(caminho, base).href
const entrada = endereco('index.html')
const recursos = [
 'index.html', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'index.png',
 'index.audio.worklet.js', 'index.audio.position.worklet.js',
 'index.js?v=2a627b7864fda30a', 'index.wasm.bin', 'index.pck.bin?v=' + pacote
].map(endereco)
const permitidos = new Set(recursos)

self.addEventListener('install', evento => {
 // addAll é atômico. Se a conexão cair, a instalação antiga permanece utilizável.
 // Reaproveite os downloads da primeira visita no cache HTTP.
 evento.waitUntil((async () => {
  const cache = await caches.open(nome)
  const pedidos = recursos.map(url => new Request(url, {
   cache: url === entrada ? 'no-cache' : 'default', credentials: 'same-origin', redirect: 'error'
  }))
  await cache.addAll(pedidos)
  const html = await (await cache.match(entrada)).text()
  if (!html.includes(pacote)) {
   await caches.delete(nome)
   throw new Error('A página e o pacote pertencem a versões diferentes.')
  }
 })())
})

// Atualizações aguardam a saída da versão anterior. Nunca interromper uma partida.
self.addEventListener('activate', evento => {
 evento.waitUntil((async () => {
  const chaves = await caches.keys()
  await Promise.all(chaves.filter(k => k.startsWith(prefixo) && k !== nome).map(k => caches.delete(k)))
  await self.clients.claim()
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
  const salvo = await cache.match(chave)
  if (salvo) return salvo
  const resposta = await fetch(pedido)
  if (resposta.ok && !resposta.redirected) {
   try { await cache.put(chave, resposta.clone()) } catch {}
  }
  return resposta
 })())
})
