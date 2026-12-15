// Roda antes de desenhar a página (sem esperar o app):
// aplica o tema claro/escuro para não piscar e avisa se o app demorar.
(function () {
  var t = null;
  try { t = localStorage.getItem('deusprovera_tema'); } catch (e) { }
  if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
  document.documentElement.dataset.tema = t;
  var meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = t === 'escuro' ? '#17181b' : '#ffffff';

  setTimeout(function () {
    var el = document.querySelector('#app .carregando');
    if (!el) return;
    var box = document.createElement('div');
    box.style.cssText = 'max-width:420px;padding:20px;text-align:center';
    var b = document.createElement('b');
    if (location.protocol === 'file:') {
      b.textContent = 'Abra pelo endereço do servidor.';
      box.append(b, document.createElement('br'), 'Este arquivo não funciona aberto direto. No computador, rode node servidor.js e abra o endereço que aparecer.');
    } else {
      b.textContent = 'Demorando para carregar.';
      var a = document.createElement('a'); a.href = ''; a.textContent = 'tente de novo';
      box.append(b, document.createElement('br'), 'Confira a internet ou o Wi-Fi e ', a, '.');
    }
    el.replaceChildren(box);
  }, 6000);
})();
