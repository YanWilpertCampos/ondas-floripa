// Guarda as telas para o app abrir sem internet. Busca primeiro na rede.
const CACHE = 'ondas-v14';
const ARQUIVOS = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icone.png', 'js/app.js', 'js/graficos.js', 'js/config.js', 'js/conta.js', 'js/externo/supabase-2.121.0.js', 'js/diario.js', 'js/quedas.js', 'js/album.js', 'js/zip.js', 'js/enquadrar.js', 'js/galera.js', 'js/medalhoes.js', 'js/dados.js', 'js/calculos.js', 'js/praias.js', 'js/relatos.js', 'js/fotos.js', 'js/rosto.js', 'dados/mare-2027.js'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS))));

self.addEventListener('fetch', (e) => {
  if (new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        // a volta do login traz um codigo no endereco: nao guardar
        if (r.ok && !/[?&](code|error)=/.test(e.request.url)) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); }
        return r;
      })
      .catch(() => caches.match(e.request)),
  );
});
