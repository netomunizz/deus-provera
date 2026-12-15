// ============================================================
//  Deus Proverá — telas
// ============================================================
import { db, uid, normUser, hojeStr, cardapioInicial } from './db.js';
import { CATEGORIAS } from './cardapio.js';
import { svg, semEmoji } from './icones.js';
import { CONFIG } from './config.js';

// ---------- utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = n => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
const num = s => {
  if (typeof s === 'number') return s;
  s = String(s || '').replace(/\s|R\$/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const v = parseFloat(s); return isNaN(v) ? 0 : v;
};
const fmtNum = n => (Number(n) || 0).toFixed(2).replace('.', ',');
const hora = iso => iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
const dataHora = iso => iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
const clone = x => JSON.parse(JSON.stringify(x));
const soma = itens => r2(itens.reduce((s, i) => s + i.preco * i.qtd, 0));
const agoraISO = () => new Date().toISOString();
const minutos = iso => Math.max(0, Math.floor((Date.now() - new Date(iso)) / 60000));
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

let toastTimer;
function toast(msg, erro = false) {
  const t = $('#toast'); t.textContent = semEmoji(msg); t.className = 'on' + (erro ? ' erro' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.className = ''), erro ? 4200 : 2200);
}

// ---------- tema claro / escuro ----------
const TEMA_KEY = 'deusprovera_tema';
const temaAtual = () => document.documentElement.dataset.tema || 'claro';
function aplicarTema(t) {
  document.documentElement.dataset.tema = t;
  const m = $('meta[name=theme-color]'); if (m) m.content = t === 'escuro' ? '#17181b' : '#ffffff';
}
// ---------- formato da tela: Mobile ou PC ----------
const LAYOUT = 'deusprovera_layout';
const telaLarga = () => window.innerWidth >= 900;
const modoTela = () => !telaLarga() ? 'mobile' : (localStorage.getItem(LAYOUT) || (window.innerWidth >= 1024 ? 'pc' : 'mobile'));
function aplicarLayout() {
  const m = modoTela(), logado = !!S.me;
  document.body.classList.toggle('pc', logado && m === 'pc');
  document.body.classList.toggle('mobile-largo', logado && m === 'mobile' && telaLarga());
}
const botaoLayout = () => !telaLarga() ? '' : `<div class="seg-tela" role="group" aria-label="Formato da tela">
  ${[['mobile', 'celular', 'Mobile'], ['pc', 'monitor', 'PC']].map(([m, ic, nome]) =>
    `<button data-a="layout" data-m="${m}" aria-pressed="${modoTela() === m}" aria-label="Versão ${nome}" title="Versão ${nome}">${svg(ic, 'p')}<span class="txt">${nome}</span></button>`).join('')}</div>`;
let largaAntes = telaLarga();
window.addEventListener('resize', () => { if (telaLarga() !== largaAntes) { largaAntes = telaLarga(); if (S.me) render(); } else aplicarLayout(); });
const botaoTema = (cls = 'btn-topo so-icone') =>
  `<button class="${cls}" data-a="tema" aria-label="${temaAtual() === 'escuro' ? 'Usar modo claro' : 'Usar modo escuro'}">${svg(temaAtual() === 'escuro' ? 'sun' : 'moon')}</button>`;

// ---------- estado ----------
const S = {
  me: null, view: '', semAdmin: false,
  produtos: [], clientes: [], caixas: [], pedidos: [], pedidosCaixa: [], usuarios: [], favoritos: [], cat: '',
  carrinho: novoCarrinho(),
  filtroPedidos: 'abertas', cadTab: 'produtos', buscaCli: '',
  rel: { aba: 'resumo', cli: '', periodo: 'hoje', ini: hojeStr(), fim: hojeStr(), dados: null, carregando: false },
  sheets: [], pendente: false, conhecidos: null,
  sel: new Set(), juntar: false, // comandas marcadas no caixa
};
function novoCarrinho() { return { cliente_id: null, cliente_nome: '', mesa: '', tipo: 'local', endereco: '', taxa: '', obs: '', itens: [] }; }

const PAPEIS = { admin: 'Administrador', caixa: 'Administrador', garcom: 'Garçom', cozinha: 'Cozinha' };
const tem = (...p) => S.me && p.includes(S.me.papel);

const ABAS = [
  { id: 'caixa', nome: 'Caixa', ic: 'wallet', p: ['admin', 'caixa'] },
  { id: 'pedidos', nome: 'Comandas', ic: 'receipt', p: ['admin', 'caixa', 'garcom', 'cozinha'] },
  { id: 'cozinha', nome: 'Cozinha', ic: 'chef', p: ['admin', 'caixa', 'garcom', 'cozinha'] },
  { id: 'conferencia', nome: 'Conferência', ic: 'conferir', p: ['admin', 'caixa'] },
  { id: 'relatorios', nome: 'Relatórios', ic: 'chart', p: ['admin', 'caixa'] },
  { id: 'cadastros', nome: 'Cadastros', ic: 'sliders', p: ['admin', 'caixa'] },
];
const INICIAL = { admin: 'caixa', caixa: 'caixa', garcom: 'pedidos', cozinha: 'cozinha' };
const minhasAbas = () => ABAS.filter(a => a.p.includes(S.me.papel));

const STATUS = {
  novo: ['Na fila', 'e-novo'], preparo: ['Preparando', 'e-preparo'], pronto: ['Pronto', 'e-pronto'],
  entregue: ['Entregue', 'e-entregue'], cancelado: ['Cancelado', 'e-cancelado'],
};
const FORMAS = { dinheiro: ['cash', 'Dinheiro'], pix: ['pix', 'Pix'], credito: ['card', 'Crédito'], debito: ['card', 'Débito'] };

const caixaAberto = () => S.caixas.find(c => !c.fechado_em) || null;
const pedido = id => S.pedidos.find(p => p.id === id) || S.pedidosCaixa.find(p => p.id === id);
const emAberto = p => p && !p.pago && p.status !== 'cancelado';
// comanda excluída aparece (e pode voltar) só por 30 minutos; depois some das listas
const recemExcluida = p => p.status === 'cancelado' && !!p.cancelado_em && Date.now() - new Date(p.cancelado_em) < 30 * 60000;
const naCozinha = p => ['novo', 'preparo', 'pronto'].includes(p.status);

// como a comanda aparece: mesa ou nome; o número é o último recurso
const ehDelivery = p => p.tipo === 'delivery';
// taxa de entrega do delivery: de R$ 0 a R$ 20, já somada no total da comanda
const TAXA_MAX = 20;
const taxaDe = p => ehDelivery(p) ? r2(p.taxa_entrega) : 0;
// lê a taxa digitada; null quando está vazia ou fora de 0 a 20
const lerTaxa = s => {
  const t = String(s ?? '').trim();
  if (!/\d/.test(t) || /-/.test(t)) return null;
  const v = r2(num(t));
  return v >= 0 && v <= TAXA_MAX ? v : null;
};
// valor em dinheiro digitado: vazio vale 0; letras ou sinal de menos não valem (devolve null)
const lerDinheiro = (s, max = 100000) => {
  const t = String(s ?? '').trim();
  if (!t) return 0;
  if (!/^(R\$\s*)?[\d.,\s]+$/.test(t) || !/\d/.test(t)) return null;
  const v = r2(num(t));
  return v >= 0 && v <= max ? v : null;
};
const taxaTxt = v => r2(v).toFixed(2).replace('.', ',');
const taxaCarrinho = c => c.tipo === 'delivery' ? (lerTaxa(c.taxa) ?? 0) : 0;
const totalCarrinho = c => r2(soma(c.itens) + taxaCarrinho(c));
const tituloTxt = p => p.mesa ? `Mesa ${p.mesa}` : p.cliente_nome ? p.cliente_nome : ehDelivery(p) ? 'Delivery' : 'Balcão';
const titulo = p => esc(tituloTxt(p));
const subtitulo = p => [p.mesa && p.cliente_nome ? esc(p.cliente_nome) : '', `#${p.numero}`, hora(p.criado_em)].filter(Boolean).join(' · ');
const ENTREGA = { aguardando: 'Preparando', saiu: 'Saiu para entrega', concluida: 'Entregue' };
const chipDelivery = p => ehDelivery(p) ? `<span class="estado e-delivery">${p.entrega ? 'Delivery · ' + ENTREGA[p.entrega] : 'Delivery'}</span>` : '';

// ---------- eventos (delegação) ----------
const A = {}, I = {}, C = {}, F = {};
const seguro = fn => async (...a) => { try { await fn(...a); } catch (e) { console.error(e); toast(e.message || String(e), true); } };
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const fn = A[el.dataset.a]; if (!fn) return;
  e.preventDefault(); e.stopPropagation(); seguro(fn)(el.dataset, el, e);
});
document.addEventListener('input', e => { const el = e.target.closest('[data-i]'); if (el && I[el.dataset.i]) seguro(I[el.dataset.i])(el.dataset, el, e); });
document.addEventListener('change', e => { const el = e.target.closest('[data-c]'); if (el && C[el.dataset.c]) seguro(C[el.dataset.c])(el.dataset, el, e); });
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-f]'); if (!f) return;
  e.preventDefault(); seguro(F[f.dataset.f])(f);
});
document.addEventListener('focusout', () => setTimeout(() => { if (S.pendente && !digitandoNoMain()) { S.pendente = false; render(); } }, 50));

A.tema = () => {
  const t = temaAtual() === 'escuro' ? 'claro' : 'escuro';
  localStorage.setItem(TEMA_KEY, t); aplicarTema(t); render(); repintarDinamicas();
};

// ---------- folhas (janelas de baixo) ----------
let aoFecharTudo = null;
function abrirSheet(render, { dinamica = false, depois } = {}) {
  document.activeElement?.blur?.();
  const el = document.createElement('div');
  el.className = 'fundo-sheet';
  el.innerHTML = '<div class="sheet" role="dialog" aria-modal="true"></div>';
  const s = { render, dinamica, depois, el };
  el.addEventListener('click', e => { if (e.target === el) fecharSheet(); });
  S.sheets.push(s);
  $('#sheets').append(el);
  pintarSheet(s);
  requestAnimationFrame(() => el.querySelector('[autofocus]')?.focus());
  document.body.style.overflow = 'hidden'; document.body.classList.add('com-sheet');
  history.pushState({ sh: S.sheets.length }, '');
  return s;
}
function pintarSheet(s) {
  const sh = s.el.firstChild, st = sh.scrollTop;
  const rol = {}; sh.querySelectorAll('[data-rolar]').forEach(e => (rol[e.dataset.rolar] = e.scrollTop));
  sh.innerHTML = s.render();
  // classes no lugar de :has() (navegadores antigos não entendem :has)
  sh.classList.toggle('com-pdv', !!sh.querySelector('.pdv'));
  sh.classList.toggle('com-prod', !!sh.querySelector('.fixa-prod'));
  sh.scrollTop = st;
  sh.querySelectorAll('[data-rolar]').forEach(e => { if (rol[e.dataset.rolar]) e.scrollTop = rol[e.dataset.rolar]; });
  s.depois && s.depois(sh);
}
const topoSheet = () => S.sheets[S.sheets.length - 1];
function repintarTopo() { const s = topoSheet(); s && pintarSheet(s); }
function repintarDinamicas() { S.sheets.forEach(s => s.dinamica && pintarSheet(s)); }
// 'voltando' conta os history.back() ainda pendentes: dois toques rápidos no X
// não podem voltar além da primeira tela (isso tiraria a pessoa do sistema)
let voltando = 0;
function fecharSheet() { if (S.sheets.length - voltando > 0) { voltando++; history.back(); } }
function fecharTodas() {
  return new Promise(res => {
    const n = S.sheets.length - voltando;
    if (n <= 0) return S.sheets.length ? (aoFecharTudo = res) : res();
    aoFecharTudo = res; voltando += n; history.go(-n);
  });
}
window.addEventListener('popstate', () => {
  const alvo = (history.state && history.state.sh) || 0;
  voltando = 0;
  while (S.sheets.length > alvo) S.sheets.pop().el.remove();
  if (!S.sheets.length) {
    document.body.style.overflow = ''; document.body.classList.remove('com-sheet');
    if (aoFecharTudo) { const f = aoFecharTudo; aoFecharTudo = null; f(); }
  }
});
const cab = (t, sub = '') => `<div class="cab-sheet"><h3>${t}${sub ? `<span class="sub">${sub}</span>` : ''}</h3>
  <button class="fechar" data-a="fechar" aria-label="Fechar">${svg('x')}</button></div>`;
A.fechar = () => fecharSheet();

// ---------- carregar dados ----------
// reajuste agendado: a partir do dia marcado o produto já vende pelo preço novo
const reajusteVenceu = p => p.reajuste_em && p.reajuste_preco != null && String(p.reajuste_em).slice(0, 10) <= hojeStr();
const precoVigente = p => reajusteVenceu(p) ? { ...p, preco: +p.reajuste_preco, _reajustado: true } : p;
const dataBR = s => String(s || '').slice(0, 10).split('-').reverse().join('/');
async function carregar(t = '*') {
  const tudo = t === '*';
  if (tudo || t === 'sistema') {
    const antes = !!S.sistema?.modo_teste;
    try { S.sistema = await db.sistema(); } catch { S.sistema = { modo_teste: false }; }
    if (t === 'sistema') {
      if (antes === !!S.sistema.modo_teste) return;
      // outro aparelho ligou/desligou o teste: tudo passa para o outro mundo
      S.conhecidos = null; S.cmdConhecidas = null; S.sel.clear(); S.cxBusca = null;
      toast(S.sistema.modo_teste ? 'Modo de teste LIGADO: o que lançar agora é só teste' : 'Modo de teste desligado: de volta às vendas de verdade');
      return carregar('*');
    }
  }
  const jobs = [];
  if (tudo || t === 'produtos') jobs.push(db.list('produtos').then(r => (S.produtos = r.map(precoVigente))));
  if (tudo || t === 'clientes') jobs.push(db.list('clientes').then(r => (S.clientes = r)));
  if (tudo || t === 'favoritos') jobs.push(db.list('favoritos').then(r => (S.favoritos = r)).catch(() => (S.favoritos = [])));
  if (tudo || t === 'caixas') jobs.push(db.list('caixas').then(r => (S.caixas = r)));
  if (tudo || t === 'pedidos') jobs.push(db.pedidosRecentes().then(r => { avisarNovos(r); S.pedidos = r; }));
  if ((tudo || t === 'profiles') && tem('admin', 'caixa')) jobs.push(db.listUsuarios().then(r => (S.usuarios = r)));
  await Promise.all(jobs);
  if ((tudo || t === 'pedidos' || t === 'caixas') && tem('admin', 'caixa')) {
    const cx = caixaAberto();
    S.pedidosCaixa = cx ? await db.pedidosDoCaixa(cx.id) : [];
  }
  // comanda paga de caixa já fechado não fica como "preparando" nem "aguardando entrega"
  if ((tudo || t === 'pedidos') && tem('admin', 'caixa') && !arrumando && S.pedidos.some(p => pendenteAposPago(p) && (!p.caixa_id || caixaDe(p.caixa_id)?.fechado_em))) {
    arrumando = true; tirarPagasDaCozinha(true).finally(() => { arrumando = false; });
  }
}
let arrumando = false;
const filaRecarga = new Set(); let timerRecarga;
db.onChange(t => {
  if (!S.me) return;
  filaRecarga.add(t);
  clearTimeout(timerRecarga);
  timerRecarga = setTimeout(seguro(async () => {
    const ts = [...filaRecarga]; filaRecarga.clear();
    if (ts.includes('*')) await carregar('*'); else await Promise.all(ts.map(carregar));
    atualizarTela();
  }), 250);
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && S.me) seguro(async () => { await carregar('*'); atualizarTela(); })();
});
function digitandoNoMain() {
  const a = document.activeElement;
  return a && a.closest && a.closest('main') && /INPUT|TEXTAREA|SELECT/.test(a.tagName);
}
function atualizarTela() {
  if (digitandoNoMain()) S.pendente = true; else render();
  repintarDinamicas();
}

// aviso sonoro de pedido novo (cozinha)
let audioCtx;
function bip() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.22].forEach(t => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0.25, audioCtx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + t + 0.18);
      o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.2);
    });
    navigator.vibrate && navigator.vibrate([150, 80, 150]);
  } catch { }
}
// som de comanda nova no caixa: "plim-plom", diferente do bip da cozinha
function plim() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state !== 'running') { audioCtx.resume().then(() => { if (audioCtx.state === 'running') plim(); }).catch(() => { }); return; }
    // toca o plim duas vezes
    [0, 0.95].flatMap(d => [[d, 1318.5], [d + 0.16, 1760], [d + 0.32, 2093]]).forEach(([t, f]) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t0 = audioCtx.currentTime + t;
      o.type = 'triangle'; o.frequency.value = f; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
      o.start(t0); o.stop(t0 + 0.6);
    });
  } catch { }
}
// o navegador só deixa tocar som depois de um toque na tela: libera no primeiro toque
document.addEventListener('pointerdown', () => {
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch { }
}, { passive: true });
const criadasAqui = new Set();
// comandas que chegaram de outro aparelho: ficam destacadas até alguém abrir (no máximo 10 minutos)
S.novasCx = new Map();
const NOVA_MAX = 10 * 60000;
const ehNova = id => { const t = S.novasCx.get(id); if (t && Date.now() - t < NOVA_MAX) return true; if (t) S.novasCx.delete(id); return false; };
const TITULO_BASE = document.title;
function tituloAviso() {
  const n = [...S.novasCx.keys()].filter(ehNova).length;
  document.title = n ? `(${n}) ${n > 1 ? 'Comandas novas' : 'Nova comanda'} · ${TITULO_BASE}` : TITULO_BASE;
}
function avisarNovos(lista) {
  const ids = new Set(lista.filter(p => p.status === 'novo').map(p => p.id + ':' + (p.itens || []).length));
  // só não avisa das comandas lançadas neste aparelho (várias pessoas podem usar o mesmo usuário)
  const novas = S.cmdConhecidas ? lista.filter(p => !S.cmdConhecidas.has(p.id) && !criadasAqui.has(p.id) && p.status !== 'cancelado' && !p.pago) : [];
  if (novas.length && tem('admin', 'caixa')) {
    const agora = Date.now(); novas.forEach(p => S.novasCx.set(p.id, agora));
    plim(); try { navigator.vibrate?.([220, 120, 220]); } catch { }
    tituloAviso();
    toast(novas.length > 1 ? `${novas.length} comandas novas chegaram` : `Nova comanda: ${tituloTxt(novas[0])}`);
  } else if (S.conhecidos && (S.me.papel === 'cozinha' || S.view === 'cozinha')) {
    if ([...ids].some(k => !S.conhecidos.has(k))) bip();
  }
  S.conhecidos = ids;
  S.cmdConhecidas = new Set(lista.map(p => p.id));
}
setInterval(async () => {
  if (!S.me || document.visibilityState !== 'visible' || !tem('admin', 'caixa', 'cozinha')) return;
  try {
  const antes = S.pedidos.length, ult = S.pedidos.reduce((m, p) => p.criado_em > m ? p.criado_em : m, '');
  await carregar('pedidos');
  const depois = S.pedidos.reduce((m, p) => p.criado_em > m ? p.criado_em : m, '');
  if (S.pedidos.length !== antes || depois !== ult) atualizarTela();
  } catch { } // sem internet: tenta de novo na próxima
}, 15000);
setInterval(() => { if (S.novasCx.size) tituloAviso(); }, 30000);
setInterval(() => {
  if (S.me && ['cozinha', 'pedidos', 'caixa'].includes(S.view) && !digitandoNoMain() && !S.sheets.length) render();
}, 20000);

// ============================================================
//  Render principal
// ============================================================
const app = $('#app');
function render() {
  aplicarLayout();
  if (!S.me) { render.ultima = null; document.body.classList.remove('entrou'); app.innerHTML = S.semAdmin ? telaPrimeiroAdmin() : telaLogin(); return; }
  const abas = minhasAbas();
  if (!abas.some(a => a.id === S.view)) S.view = INICIAL[S.me.papel];
  // animação de entrada só quando a pessoa troca de tela (não a cada atualização)
  document.body.classList.toggle('entrou', render.ultima !== S.view); render.ultima = S.view;
  const contas = {
    cozinha: S.pedidos.filter(p => ['novo', 'preparo'].includes(p.status)).length,
    caixa: S.pedidos.filter(emAberto).length,
    pedidos: S.pedidos.filter(p => p.status === 'pronto').length,
  };
  const temAbas = abas.length > 1;
  app.innerHTML = `
    <header class="topo">
      <div class="marca"><img src="img/logo-topo.jpg" alt="">
        <div><b>${esc(CONFIG.NOME_LANCHONETE)}</b><small>${esc(S.me.nome || S.me.username)} · ${PAPEIS[S.me.papel]}</small></div></div>
      ${botaoLayout()}
      ${botaoTema()}
      <button class="btn-topo" data-a="sair">${svg('logout', 'p')}Sair</button>
    </header>
    ${S.sistema?.modo_teste ? `<button class="faixa-teste" data-a="verModoTeste">${svg('alert', 'p')}<span><b>MODO DE TESTE</b> · nada aqui é venda de verdade</span></button>` : ''}
    ${db.modo === 'demo' ? '<div class="faixa-modo">Demonstração: os dados ficam só neste aparelho</div>' : ''}
    ${db.modo === 'rede' ? '<div class="faixa-modo">Teste na rede interna</div>' : ''}
    <main class="${temAbas ? '' : 'sem-nav'}">${VIEWS[S.view]()}</main>
    ${temAbas ? `<nav class="nav">${abas.map(a => `
      <button class="${a.id === S.view ? 'ativa' : ''}" data-a="aba" data-id="${a.id}" ${a.id === S.view ? 'aria-current="page"' : ''}>
        <span class="pilula">${svg(a.ic)}</span>${a.nome}${contas[a.id] ? `<span class="bolinha">${contas[a.id]}</span>` : ''}
      </button>`).join('')}</nav>` : ''}
    ${S.view === 'novo' ? barraCarrinho(temAbas) : ''}
    ${S.view === 'caixa' ? barraSelecao(temAbas) : ''}`;
  if (S.view === 'relatorios') { const per = app.querySelector('.rel-per'), sel = per?.querySelector('.sel'); if (per && sel) per.scrollLeft = Math.max(0, sel.offsetLeft - per.offsetLeft - 14); }
}
A.layout = d => { localStorage.setItem(LAYOUT, d.m); render(); window.scrollTo(0, 0); };
A.aba = d => {
  S.view = d.id; localStorage.setItem('lanch_aba_' + S.me.id, d.id);
  render(); window.scrollTo(0, 0);
  if (d.id === 'relatorios') { S.rel.periodo = 'hoje'; carregarRelatorio(); }
};
A.sair = async () => {
  if (!confirm('Sair do sistema?')) return;
  await db.logout(); S.me = null; S.carrinho = novoCarrinho(); S.conhecidos = null; S.cmdConhecidas = null; S.sel.clear(); render();
};

// ============================================================
//  Entrada
// ============================================================
// Tela de entrada: a marca em cima (celular) ou à esquerda (computador), o formulário numa folha clara.
const saudacao = () => { const h = new Date().getHours(); return h < 5 ? 'Boa noite!' : h < 12 ? 'Bom dia!' : h < 18 ? 'Boa tarde!' : 'Boa noite!'; };
let entradaAnimada = false; // a chegada anima só na primeira vez, não a cada troca de tema
function cascaEntrada(conteudo, extra = '') {
  const anima = !entradaAnimada; entradaAnimada = true;
  return `<div class="login ${anima ? 'anima' : ''}">
    <section class="login-marca" aria-label="Lanchonete Deus Proverá, Acarajé e Cia">
      <div class="login-topo">${botaoTema('btn-topo so-icone btn-vidro')}</div>
      <div class="login-sol" aria-hidden="true"></div>
      <img class="login-logo" src="icons/icon-512.png" width="512" height="512" alt="Lanchonete Deus Proverá, Acarajé e Cia. Deus é bom o tempo todo">
      <p class="login-frase">Comandas, cozinha e caixa num lugar só.</p>
    </section>
    <main class="login-folha"><div class="login-conteudo">${conteudo}</div>${extra}</main>
  </div>`;
}
const campoEntrada = ({ rotulo, nome, ico, tipo = 'text', extra = '', senha = false }) => `
  <label class="campo-login"><span class="rotulo">${rotulo}</span>
    <span class="caixa-campo ${senha ? 'com-olho' : ''}">${svg(ico)}
      <input class="input" name="${nome}" type="${tipo}" ${extra}>
      ${senha ? `<button type="button" class="ver-senha" data-a="verSenha" aria-pressed="false">${svg('olho', 'p')}<span>Mostrar</span></button>` : ''}
    </span></label>`;
function telaLogin(erro = '') {
  const teste = db.modo === 'demo';
  return cascaEntrada(`<form data-f="login" autocomplete="on" novalidate>
      <h1>${saudacao()}</h1>
      <p class="login-sub">Entre com o seu usuário e senha.</p>
      ${campoEntrada({ rotulo: 'Usuário', nome: 'u', ico: 'user', extra: 'autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next" required' })}
      ${campoEntrada({ rotulo: 'Senha', nome: 's', ico: 'key', tipo: 'password', senha: true, extra: 'autocomplete="current-password" enterkeyhint="go" required' })}
      <p class="aviso-caps" id="aviso-caps" hidden>${svg('alert', 'p')}O Caps Lock está ligado</p>
      <div class="erro-login" id="login-erro" role="alert" ${erro ? '' : 'hidden'}>${svg('alert', 'p')}<span>${esc(erro)}</span></div>
      <button class="btn marca gg bloco btn-entrar" type="submit"><span>Entrar</span>${svg('chevron', 'p')}</button>
      <p class="login-ajuda">Esqueceu a senha? Peça para o administrador trocar.</p>
    </form>`,
    teste ? `<footer class="login-demo">
      <p>Demonstração: os dados ficam só neste aparelho. Entrar direto como:</p>
      <div class="opcoes">${[['admin', 'Administrador'], ['garcom', 'Garçom'], ['cozinha', 'Cozinha']].map(([u, n]) => `<button type="button" class="opcao" data-a="demoLogin" data-u="${u}">${n}</button>`).join('')}</div></footer>` : '');
}
function erroEntrada(msg) {
  const box = $('#login-erro'); if (!box) return;
  box.querySelector('span').textContent = msg; box.hidden = !msg;
}
function botaoCarregando(btn, carregando, texto) {
  btn.disabled = carregando; btn.classList.toggle('carregando', carregando);
  btn.querySelector('span').textContent = texto;
}
F.login = async f => {
  const btn = f.querySelector('button[type=submit]');
  if (!f.u.value.trim()) { erroEntrada('Escreva o seu usuário.'); f.u.focus(); return; }
  if (!f.s.value) { erroEntrada('Escreva a sua senha.'); f.s.focus(); return; }
  erroEntrada(''); botaoCarregando(btn, true, 'Entrando…');
  try { S.me = await db.login(f.u.value, f.s.value); await entrar(); }
  catch (e) { erroEntrada(e.message); botaoCarregando(btn, false, 'Entrar'); f.s.select(); }
};
A.demoLogin = async d => { const f = $('form[data-f=login]'); f.u.value = d.u; f.s.value = '123456'; await F.login(f); };
// mostrar a senha ajuda quem digita devagar no celular
A.verSenha = (d, el) => {
  const inp = el.parentElement.querySelector('input'); const ver = inp.type === 'password';
  inp.type = ver ? 'text' : 'password';
  el.setAttribute('aria-pressed', String(ver));
  el.innerHTML = `${svg(ver ? 'olhoFechado' : 'olho', 'p')}<span>${ver ? 'Esconder' : 'Mostrar'}</span>`;
  inp.focus({ preventScroll: true });
};
// aviso de Caps Lock ligado no campo de senha
['keydown', 'keyup'].forEach(t => document.addEventListener(t, e => {
  if (!e.target?.matches?.('.login input[type=password], .login input[name=s], .login input[name=s2]') || !e.getModifierState) return;
  const a = document.getElementById('aviso-caps'); if (a) a.hidden = !e.getModifierState('CapsLock');
}));

function telaPrimeiroAdmin() {
  return cascaEntrada(`<form data-f="primeiroAdmin" novalidate>
    <h1>Primeiro acesso</h1>
    <p class="login-sub">Crie o usuário do dono. Ele também faz o caixa.</p>
    ${campoEntrada({ rotulo: 'Seu nome', nome: 'nome', ico: 'user', extra: 'autocomplete="name" required' })}
    ${campoEntrada({ rotulo: 'Usuário (para entrar)', nome: 'u', ico: 'user', extra: 'autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="ex.: joao" required' })}
    ${campoEntrada({ rotulo: 'Senha (mínimo 6)', nome: 's', ico: 'key', tipo: 'password', senha: true, extra: 'minlength="6" autocomplete="new-password" required' })}
    ${campoEntrada({ rotulo: 'Repita a senha', nome: 's2', ico: 'key', tipo: 'password', senha: true, extra: 'minlength="6" autocomplete="new-password" required' })}
    <p class="aviso-caps" id="aviso-caps" hidden>${svg('alert', 'p')}O Caps Lock está ligado</p>
    <div class="erro-login" id="login-erro" role="alert" hidden>${svg('alert', 'p')}<span></span></div>
    <button class="btn marca gg bloco btn-entrar" type="submit"><span>Criar e entrar</span>${svg('chevron', 'p')}</button>
    <button class="btn fantasma bloco" type="button" data-a="jaTenhoConta" style="margin-top:8px">Já tenho conta</button>
  </form>`);
}
F.primeiroAdmin = async f => {
  if (!f.nome.value.trim()) { erroEntrada('Escreva o seu nome.'); f.nome.focus(); return; }
  if (!normUser(f.u.value)) { erroEntrada('Usuário inválido. Use letras e números.'); f.u.focus(); return; }
  if (f.s.value.length < 6) { erroEntrada('A senha precisa ter pelo menos 6 letras ou números.'); f.s.focus(); return; }
  if (f.s.value !== f.s2.value) { erroEntrada('As duas senhas não são iguais.'); f.s2.focus(); return; }
  const btn = f.querySelector('button[type=submit]'); erroEntrada(''); botaoCarregando(btn, true, 'Criando…');
  try {
    S.me = await db.criarPrimeiroAdmin({ nome: f.nome.value.trim(), username: f.u.value, senha: f.s.value });
    S.semAdmin = false; await entrar(); toast('Administrador criado');
  } catch (e) { erroEntrada(e.message); botaoCarregando(btn, false, 'Criar e entrar'); }
};
A.jaTenhoConta = () => { S.semAdmin = false; render(); };

async function entrar() {
  S.view = localStorage.getItem('lanch_aba_' + S.me.id) || INICIAL[S.me.papel];
  await carregar('*');
  render();
  if (S.view === 'relatorios') carregarRelatorio();
  if (tem('admin', 'caixa')) atualizarFotosCardapio().then(gravarReajustesVencidos).catch(console.error);
}
// produtos do cardápio que ainda apontam para fotos antigas passam a usar as novas
// grava de vez os reajustes cuja data já chegou
async function gravarReajustesVencidos() {
  const vencidos = S.produtos.filter(p => p._reajustado);
  if (!vencidos.length) return;
  for (const p of vencidos) await db.update('produtos', p.id, { preco: p.preco, reajuste_preco: null, reajuste_em: null });
  await carregar('produtos'); atualizarTela();
  toast(`Preços novos valendo: ${plural(vencidos.length, 'produto', 'produtos')}`);
}
async function atualizarFotosCardapio() {
  const novas = Object.fromEntries(cardapioInicial().map(p => [p.nome.toLowerCase(), p.imagem_url]));
  const trocar = S.produtos.filter(p => {
    const n = novas[p.nome.toLowerCase()];
    return n && (!p.imagem_url || p.imagem_url.startsWith('img/produtos/')) && p.imagem_url !== n;
  });
  if (!trocar.length) return;
  for (const p of trocar) await db.update('produtos', p.id, { imagem_url: novas[p.nome.toLowerCase()] });
  await carregar('produtos'); atualizarTela();
}

// ============================================================
//  Peças comuns
// ============================================================
const iconeCat = c => /refrig|suco|caldo|bebida|cerveja/i.test(c || '') ? 'cup' : /água|agua/i.test(c || '') ? 'droplet' : 'utensils';
const fotoProd = p => p.imagem_url
  ? `<img src="${esc(p.imagem_url)}" alt="" loading="lazy">`
  : `<span class="ph">${svg(iconeCat(p.categoria))}</span>`;
const estado = p => `<span class="estado ${STATUS[p.status][1]}">${STATUS[p.status][0]}</span>`;
// tempo desde que a comanda foi lançada, até ficar pronta: 20 min entrando em atraso, 30 atrasado, 1 hora urgente
const NIVEIS = [[60, 'urgente', 'Urgente'], [30, 'atrasado', 'Atrasado'], [20, 'quase', 'Entrando em atraso']];
const esperando = p => ['novo', 'preparo'].includes(p.status);
// comanda lançada antes de abrir o caixa só começa a contar quando o caixa abre; caixa fechado não conta
function inicioTempo(p) {
  const cx = caixaAberto(); if (!cx) return null;
  return p.criado_em > cx.aberto_em ? p.criado_em : cx.aberto_em;
}
const minutosEspera = p => { const i = inicioTempo(p); return i == null ? null : minutos(i); };
const nivelAtraso = p => { const m = esperando(p) ? minutosEspera(p) : null; return m == null ? null : NIVEIS.find(([l]) => m >= l) || null; };
const tempoTxt = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
function seloTempo(p) {
  if (!esperando(p)) return '';
  const m = minutosEspera(p);
  if (m == null) return `<span class="tempo-chip parado">${svg('clock', 'p')}Conta quando abrir o caixa</span>`;
  const n = nivelAtraso(p);
  return `<span class="tempo-chip ${n ? n[1] : ''}">${svg('clock', 'p')}${tempoTxt(m)}${n ? ` · ${n[2]}` : ''}</span>`;
}
const opsTxt = it => (it.opcoes || []).map(o => esc(o.nome)).join(' · ');
const qtdItens = p => { const n = p.itens.reduce((s, i) => s + i.qtd, 0); return plural(n, 'item', 'itens'); };
const vazio = (ic, t, sub = '') => `<div class="vazio">${svg(ic)}<b>${t}</b>${sub}</div>`;

function listaItens(p) {
  return `<ul class="itens">${p.itens.map(it => `<li>
    <span class="q">${it.qtd}×</span>
    <span class="n">${esc(it.nome)}${it.novo ? '<span class="novo-tag">novo</span>' : ''}
      ${it.opcoes?.length ? `<span class="op">${opsTxt(it)}</span>` : ''}
      ${it.obs ? `<span class="op">Obs.: ${esc(it.obs)}</span>` : ''}</span>
    <span class="v">${brl(it.preco * it.qtd)}</span></li>`).join('')}</ul>`;
}

// linha de comanda: mesa ou nome + valor; um toque abre os itens
function linhaComanda(p, { juntar = false } = {}) {
  const sel = S.sel.has(p.id);
  const selo = p.mesa ? `<small>Mesa</small><b>${esc(p.mesa)}</b>`
    : ehDelivery(p) ? svg('bike') : p.cliente_nome ? `<b>${esc(p.cliente_nome.trim()[0].toUpperCase())}</b>` : svg('store');
  const entregues = p.itens.filter(i => i.entregue).reduce((s, i) => s + i.qtd, 0);
  const total = p.itens.reduce((s, i) => s + i.qtd, 0);
  const nova = !juntar && !p.pago && p.status !== 'cancelado' && ehNova(p.id);
  return `<button class="cmd ${sel ? 'sel' : ''} ${nova ? 'nova' : ''} ${p.status === 'cancelado' ? 'cancelado' : ''}" data-a="${juntar ? 'marcar' : 'abrirComanda'}" data-id="${p.id}" ${juntar ? `aria-pressed="${sel}"` : ''}>
    ${juntar ? `<span class="marcar">${svg('check', 'p')}</span>` : ''}
    <span class="selo ${ehDelivery(p) ? 'delivery' : ''}">${selo}</span>
    <span class="meio"><b>${nova ? '<span class="tag-nova">NOVA</span>' : ''}${titulo(p)}</b>
      <span class="l">${subtitulo(p)}</span>
      <span class="l">${estado(p)}${seloTempo(p)}${chipDelivery(p)}${p.pago ? '<span class="estado e-pago">Pago</span>' : ''}${entregues && entregues < total ? `<span class="muted">${entregues} de ${total} entregues</span>` : ''}</span></span>
    <span class="fim"><b>${brl(p.pago ? p.total : p.subtotal)}</b><small>${qtdItens(p)}</small></span>
  </button>`;
}

// ---------- grupos de produtos ----------
const ORDEM_CAT = CATEGORIAS.map(c => c[0]);
const ordemCat = (a, b) => {
  const ia = ORDEM_CAT.indexOf(a), ib = ORDEM_CAT.indexOf(b);
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
};
const categorias = () => [...new Set(S.produtos.filter(p => p.ativo).map(p => p.categoria || 'Outros'))].sort(ordemCat);

const semAcento = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
function qtdDe(alvo) {
  const itens = alvo === 'carrinho' ? S.carrinho.itens : (pedido(alvo)?.itens || []);
  const q = {}; itens.forEach(i => (q[i.produto_id] = (q[i.produto_id] || 0) + i.qtd)); return q;
}
function seletorProdutos(alvo) {
  const temFav = favs().length > 0;
  const cats = [...(temFav ? ['Favoritos'] : []), 'Todos', ...categorias()];
  if (!cats.includes(S.cat)) S.cat = 'Todos';
  const buscando = !!semAcento(S.buscaProd);
  return `<div class="fixa-prod">
      <label class="busca">${svg('search')}<input class="input" type="search" data-i="buscaProd" data-alvo="${esc(alvo)}" value="${esc(S.buscaProd || '')}" placeholder="Buscar produto" autocomplete="off" aria-label="Buscar produto"></label>
      <div class="pilulas" role="tablist">${cats.map(c => { const on = !buscando && c === S.cat; return c === 'Favoritos'
        ? `<button class="pilula-btn so-estrela ${on ? 'sel' : ''}" role="tab" aria-selected="${on}" aria-label="Favoritos" title="Favoritos" data-a="cat" data-c="Favoritos">${svg('star', 'p')}</button>`
        : `<button class="pilula-btn ${on ? 'sel' : ''}" role="tab" aria-selected="${on}" data-a="cat" data-c="${esc(c)}">${esc(c)}</button>`; }).join('')}</div></div>
    <div class="cardapio lista-prod">${listaProdutos(alvo)}</div>`;
}
function listaProdutos(alvo) {
  const q = qtdDe(alvo), t = semAcento(S.buscaProd);
  let lista = S.produtos.filter(p => p.ativo);
  if (!t && S.cat === 'Favoritos') {
    const fs = favs();
    return fs.length ? fs.map(x => cardFav(x.f, x.p, alvo)).join('')
      : `<div style="grid-column:1/-1">${vazio('star', 'Nenhum favorito ainda', 'Monte um item e toque em Salvar como favorito.')}</div>`;
  }
  if (t) lista = lista.filter(p => semAcento(p.nome + ' ' + (p.categoria || '')).includes(t));
  else if (S.cat !== 'Todos') lista = lista.filter(p => (p.categoria || 'Outros') === S.cat);
  if (!lista.length) return `<div style="grid-column:1/-1">${vazio('search', 'Nenhum produto encontrado', 'Confira o nome ou toque em Todos.')}</div>`;
  if (t || S.cat !== 'Todos') return lista.map(p => cardProduto(p, alvo, q[p.id])).join('');
  return categorias().map(c => `<h3 class="grupo-titulo">${esc(c)}</h3>` +
    lista.filter(p => (p.categoria || 'Outros') === c).map(p => cardProduto(p, alvo, q[p.id])).join('')).join('');
}
I.buscaProd = (d, el) => {
  S.buscaProd = el.value;
  const box = el.closest('.sheet') || document;
  box.querySelector('.lista-prod').innerHTML = listaProdutos(d.alvo);
  box.querySelectorAll('.pilula-btn').forEach(b => b.classList.toggle('sel', !semAcento(S.buscaProd) && b.dataset.c === S.cat));
};
function cardProduto(p, alvo, qtd) {
  const det = p.grupos?.length ? p.grupos.map(g => g.tipo === 'retirar' ? g.opcoes.map(o => o.nome).join(', ') : g.nome).join(' · ') : '';
  const add = `data-a="addProd" data-id="${p.id}" data-alvo="${alvo}"`;
  return `<div class="prato ${qtd ? 'tem' : ''}">
    <button class="prato-toque" ${add} aria-label="Adicionar ${esc(p.nome)}">
      <span class="foto">${fotoProd(p)}</span>
      <span class="info"><span class="nome">${esc(p.nome)}</span>${det ? `<span class="det">${esc(det)}</span>` : ''}<span class="valor">${brl(p.preco)}</span></span></button>
    ${controleQtd(qtd, add, `data-a="menosProd" data-id="${p.id}" data-alvo="${alvo}"`, p.nome)}</div>`;
}
// sem nada lançado: botão +. Já lançado: − quantidade +
const controleQtd = (qtd, add, menos, nome) => qtd
  ? `<div class="passo no-card" role="group" aria-label="${esc(nome)}: ${qtd} no pedido">
      <button ${menos} aria-label="Tirar um">${svg('minus')}</button><span class="v">${qtd}</span>
      <button ${add} aria-label="Pôr mais um">${svg('plus')}</button></div>`
  : `<button class="mais" ${add} aria-label="Adicionar ${esc(nome)}">${svg('plus')}</button>`;

// ---------- favoritos: itens já montados, um toque e lança ----------
const itensDe = alvo => alvo === 'carrinho' ? S.carrinho.itens : (pedido(alvo)?.itens || []);
const mesmasOpcoes = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
function favValido(f, p) {
  const e = f.escolhas || [], gs = p.grupos || [];
  return e.length === gs.length && gs.every((g, gi) => g.tipo === 'retirar'
    ? Array.isArray(e[gi]) && e[gi].every(oi => g.opcoes[oi]) : Number.isInteger(e[gi]) && !!g.opcoes[e[gi]]);
}
const favs = () => S.favoritos.map(f => ({ f, p: S.produtos.find(x => x.id === f.produto_id && x.ativo) }))
  .filter(x => x.p && favValido(x.f, x.p));
const favOpcoes = (f, p) => opcoesEscolhidas({ p, esc: f.escolhas || [] });
const favPreco = (f, p) => r2(p.preco + favOpcoes(f, p).reduce((s, o) => s + (o.extra || 0), 0));
const favExiste = (pid, esc) => S.favoritos.find(f => f.produto_id === pid && mesmasOpcoes(f.escolhas, esc));
function cardFav(f, p, alvo) {
  const ops = favOpcoes(f, p);
  const qtd = itensDe(alvo).filter(i => i.produto_id === p.id && mesmasOpcoes(i.opcoes, ops)).reduce((s, i) => s + i.qtd, 0);
  const add = `data-a="addFav" data-f="${f.id}" data-alvo="${alvo}"`;
  return `<div class="prato fav ${qtd ? 'tem' : ''}">
    <button class="prato-toque" ${add} aria-label="Lançar ${esc(p.nome)}">
      <span class="foto">${fotoProd(p)}<span class="estrela">${svg('star', 'p')}</span></span>
      <span class="info"><span class="nome">${esc(p.nome)}</span>${ops.length ? `<span class="det">${esc(ops.map(o => o.nome).join(' · '))}</span>` : ''}<span class="valor">${brl(favPreco(f, p))}</span></span></button>
    ${controleQtd(qtd, add, `data-a="menosFav" data-f="${f.id}" data-alvo="${alvo}"`, p.nome)}</div>`;
}
A.addFav = async d => {
  const f = S.favoritos.find(x => x.id === d.f), p = f && S.produtos.find(x => x.id === f.produto_id);
  if (!p || !favValido(f, p)) return toast('Esse favorito mudou. Confira em Cadastros.', true);
  await addItem(d.alvo, novoItem(p, favOpcoes(f, p), 1, ''));
};
// tira um do último item igual que foi lançado
function tirarUm(alvo, igual) {
  const itens = itensDe(alvo);
  for (let ix = itens.length - 1; ix >= 0; ix--) if (igual(itens[ix])) return A.itemQtd({ alvo, ix, d: -1 });
}
A.menosProd = d => tirarUm(d.alvo, i => i.produto_id === d.id);
A.menosFav = d => {
  const f = S.favoritos.find(x => x.id === d.f), p = f && S.produtos.find(x => x.id === f.produto_id); if (!p) return;
  const ops = favOpcoes(f, p);
  return tirarUm(d.alvo, i => i.produto_id === p.id && mesmasOpcoes(i.opcoes, ops));
};
A.cat = (d, el) => {
  S.cat = d.c; S.buscaProd = '';
  if (el.closest('.sheet')) repintarTopo(); else render();
  const box = el.closest('.sheet') || document;
  box.querySelector('.pilula-btn.sel')?.scrollIntoView({ inline: 'center', block: 'nearest' });
};

// ============================================================
//  Tela: Pedir
// ============================================================
const VIEWS = {};
VIEWS.novo = () => {
  const c = S.carrinho;
  const ativos = S.produtos.filter(p => p.ativo);
  const q = {}; c.itens.forEach(i => (q[i.produto_id] = (q[i.produto_id] || 0) + i.qtd));
  return `<div class="cabeca"><h2>Novo pedido</h2>
      ${c.itens.length ? '<button class="btn peq fantasma" data-a="limparCarrinho">Limpar</button>' : ''}</div>
    ${ativos.length ? seletorProdutos('carrinho')
      : vazio('utensils', 'Nenhum produto ainda', tem('admin', 'caixa') ? 'Cadastre em Cadastros.' : '')}`;
};
A.limparCarrinho = () => { if (confirm('Apagar o pedido que está montando?')) { S.carrinho = novoCarrinho(); render(); } };

function barraCarrinho(temNav) {
  const c = S.carrinho; if (!c.itens.length) return '';
  const n = c.itens.reduce((s, i) => s + i.qtd, 0);
  return `<div class="barra-acao ${temNav ? '' : 'sem-nav'}">
    <div class="resumo"><small>${plural(n, 'item', 'itens')}</small><b>${brl(totalCarrinho(c))}</b></div>
    <button class="btn sol" data-a="revisar">Continuar${svg('chevron', 'p')}</button></div>`;
}

// adicionar produto (carrinho ou comanda existente)
A.addProd = d => {
  const p = S.produtos.find(x => x.id === d.id); if (!p) return;
  if (p.grupos?.length) {
    const padrao = g => {
      if (g.tipo === 'retirar') return [];
      const i = /pimenta/i.test(g.nome) ? g.opcoes.findIndex(o => /^sem\b/i.test(o.nome)) : -1;
      return i >= 0 ? i : 0;
    };
    S.op = { p, alvo: d.alvo, esc: p.grupos.map(padrao), qtd: 1, obs: '' };
    abrirSheet(sheetOpcoes);
  } else addItem(d.alvo, novoItem(p, [], 1, ''));
};
function novoItem(p, opcoes, qtd, obs) {
  return { id: uid(), produto_id: p.id, nome: p.nome, emoji: p.emoji, opcoes, qtd, obs,
    preco: r2(p.preco + opcoes.reduce((s, o) => s + (o.extra || 0), 0)), novo: false };
}
const mesmoItem = (a, b) => a.produto_id === b.produto_id && !a.obs && !b.obs && !a.novo && !a.entregue && !b.entregue &&
  JSON.stringify(a.opcoes) === JSON.stringify(b.opcoes);
async function addItem(alvo, item) {
  if (alvo === 'carrinho') {
    const ex = S.carrinho.itens.find(i => mesmoItem(i, item));
    if (ex) ex.qtd += item.qtd; else S.carrinho.itens.push(item);
    toast(`${item.nome} adicionado`);
    render(); repintarDinamicas();
  } else {
    await alterarItens(alvo, (itens, p) => {
      const iniciou = p.status !== 'novo';
      const it = { ...item, novo: iniciou };
      const ex = !iniciou && itens.find(i => mesmoItem(i, it));
      if (ex) ex.qtd += it.qtd; else itens.push(it);
    }, true);
    toast(`${item.nome} adicionado · total ${brl(pedido(alvo).subtotal)}`);
  }
}
const opcoesEscolhidas = o => o.p.grupos.flatMap((g, gi) => g.tipo === 'retirar'
  ? o.esc[gi].map(oi => ({ grupo: g.nome, nome: 'Sem ' + g.opcoes[oi].nome.toLowerCase(), extra: 0 }))
  : [{ grupo: g.nome, nome: g.opcoes[o.esc[gi]].nome, extra: g.opcoes[o.esc[gi]].extra || 0 }]);
function sheetOpcoes() {
  const o = S.op, p = o.p;
  const preco = r2(p.preco + opcoesEscolhidas(o).reduce((s, x) => s + x.extra, 0));
  return `${cab('Montar item')}
    <div class="foto-op">${p.imagem_url ? `<img src="${esc(p.imagem_url)}" alt="">` : `<span class="ph">${svg(iconeCat(p.categoria))}</span>`}
      <div><b>${esc(p.nome)}</b><span class="muted">${brl(p.preco)}</span>
        ${o.modo === 'fav' ? '' : `<div class="qtd-op" role="group" aria-label="Quantidade">${passo('opQtd', o.qtd)}</div>`}</div></div>
    ${p.grupos.map((g, gi) => g.tipo === 'retirar'
      ? `<div class="bloco-sheet"><h4>${esc(g.nome)} <small>toque para tirar</small></h4><div class="opcoes">
        ${g.opcoes.map((op, oi) => {
          const tirou = o.esc[gi].includes(oi);
          return `<button class="opcao ing ${tirou ? 'tirou' : 'tem'}" data-a="opTirar" data-g="${gi}" data-o="${oi}" aria-pressed="${tirou}">
            ${svg(tirou ? 'x' : 'check', 'p')}${tirou ? 'Sem ' + esc(op.nome.toLowerCase()) : esc(op.nome)}</button>`;
        }).join('')}</div></div>`
      : `<div class="bloco-sheet"><h4>${esc(g.nome)}</h4><div class="opcoes">
        ${g.opcoes.map((op, oi) => `<button class="opcao ${o.esc[gi] === oi ? 'sel' : ''}" data-a="opEsc" data-g="${gi}" data-o="${oi}" aria-pressed="${o.esc[gi] === oi}">
          ${esc(op.nome)}${op.extra ? ` <small>+${brl(op.extra)}</small>` : ''}</button>`).join('')}
      </div></div>`).join('')}
    ${o.modo === 'fav' ? '' : `<label class="campo"><span>Observação (opcional)</span>
      <input class="input" data-i="opObs" value="${esc(o.obs)}" placeholder="ex.: bem quente"></label>`}
    <div class="rodape-sheet">${o.modo === 'fav'
      ? `<button class="btn marca gg bloco" data-a="opSalvarFav" ${favExiste(p.id, o.esc) ? 'disabled' : ''}>${svg('star', 'p')}${favExiste(p.id, o.esc) ? 'Já está nos favoritos' : `Salvar favorito · ${brl(preco)}`}</button>`
      : `<button class="btn marca gg bloco" data-a="opAdd">Adicionar · ${brl(preco * o.qtd)}</button>
        ${tem('admin', 'caixa') ? `<button class="btn fantasma bloco btn-fav ${favExiste(p.id, o.esc) ? 'on' : ''}" data-a="opFav" aria-pressed="${!!favExiste(p.id, o.esc)}">${svg('star', 'p')}${favExiste(p.id, o.esc) ? 'Está nos favoritos' : 'Salvar como favorito'}</button>` : ''}`}</div>`;
}
const passo = (acao, v, attrs = '') => `<div class="passo">
  <button data-a="${acao}" data-d="-1" ${attrs} aria-label="Menos">${svg('minus')}</button><span class="v">${v}</span>
  <button data-a="${acao}" data-d="1" ${attrs} aria-label="Mais">${svg('plus')}</button></div>`;
A.opEsc = d => { S.op.esc[+d.g] = +d.o; repintarTopo(); };
A.opTirar = d => {
  const l = S.op.esc[+d.g], oi = +d.o, i = l.indexOf(oi);
  if (i >= 0) l.splice(i, 1); else l.push(oi);
  l.sort((a, b) => a - b); repintarTopo();
};
A.opQtd = d => { S.op.qtd = Math.max(1, S.op.qtd + +d.d); repintarTopo(); };
I.opObs = (d, el) => { S.op.obs = el.value; };
async function novoFavorito(produto_id, escolhas) {
  const ordem = S.favoritos.reduce((m, f) => Math.max(m, f.ordem || 0), 0) + 1;
  await db.insert('favoritos', { produto_id, escolhas: clone(escolhas), ordem });
  await carregar('favoritos');
}
A.opFav = async (d, el) => {
  const o = S.op, ja = favExiste(o.p.id, o.esc);
  el.disabled = true;
  if (ja) { if (!confirm('Tirar este item dos favoritos?')) { el.disabled = false; return; } await db.remove('favoritos', ja.id); await carregar('favoritos'); toast('Tirado dos favoritos'); }
  else { await novoFavorito(o.p.id, o.esc); toast('Salvo nos favoritos'); }
  repintarTopo(); repintarDinamicas();
};
A.opSalvarFav = async (d, el) => {
  el.disabled = true; await novoFavorito(S.op.p.id, S.op.esc);
  await fecharTodas(); render(); toast('Favorito salvo');
};
A.opAdd = async () => {
  const o = S.op;
  const item = novoItem(o.p, opcoesEscolhidas(o), o.qtd, o.obs.trim());
  fecharSheet();
  await addItem(o.alvo, item);
};

// ---------- para quem é (mesa e/ou nome) ----------
// alvo: 'carrinho' (pedido novo) ou 'dest' (mudar uma comanda já aberta)
const destino = alvo => alvo === 'carrinho' ? S.carrinho : S.dest;
function blocoDestino(alvo) {
  const d = destino(alvo);
  const deliv = d.tipo === 'delivery';
  // o nome vem primeiro: é o único campo obrigatório
  return `<div class="bloco-sheet"><h4><label for="nome-${alvo}">Nome do cliente</label></h4>
      <input class="input" id="nome-${alvo}" data-i="cliNome" data-alvo="${alvo}" value="${esc(d.cliente_nome)}" placeholder="ex.: Dona Maria" autocomplete="off" autocapitalize="words" required>
      <div class="sugestoes" id="sug-${alvo}">${sugestoes(alvo)}</div></div>
    <div class="bloco-sheet"><h4>Tipo da comanda</h4>
      <div class="mesas">
        <button class="mesa larga ${!deliv ? 'sel' : ''}" data-a="mesa" data-m="" data-alvo="${alvo}" aria-pressed="${!deliv}">${svg('store', 'p')}Comanda avulsa</button>
        <button class="mesa larga ${deliv ? 'sel' : ''}" data-a="delivery" data-alvo="${alvo}" aria-pressed="${deliv}">${svg('bike', 'p')}Delivery</button></div></div>
    ${deliv ? blocoTaxa(alvo, d) : ''}`;
}
// quanto cobrar pela entrega: obrigatório no delivery, de R$ 0 a R$ 20
function blocoTaxa(alvo, d) {
  if (d.pago) return `<div class="bloco-sheet"><h4>Taxa de entrega</h4>
    <p class="muted pequeno" style="margin:0">${brl(lerTaxa(d.taxa) ?? 0)} · comanda já paga, a taxa não muda</p></div>`;
  const v = lerTaxa(d.taxa), cli = clienteDe(d), tc = taxaDoCliente(cli);
  return `<div class="bloco-sheet"><h4><label for="taxa-${alvo}">Quanto cobrar da entrega?</label> <small>de R$ 0 a R$ ${TAXA_MAX}</small></h4>
    ${tc !== null ? `<p class="dica-taxa-cli">${svg('user', 'p')}Taxa do cadastro de ${esc(cli.nome)}: <b>${tc ? brl(tc) : 'grátis'}</b></p>` : ''}
    <div class="campo-rs"><span aria-hidden="true">R$</span><input class="input" id="taxa-${alvo}" data-i="taxa" data-alvo="${alvo}" value="${esc(d.taxa ?? '')}" inputmode="decimal" placeholder="0,00" autocomplete="off" aria-describedby="taxa-dica-${alvo}"></div>
    <div class="opcoes taxas" id="taxa-dica-${alvo}">${[0, 3, 5, 8, 10].map(x => `<button class="opcao ${v === x ? 'sel' : ''}" data-a="taxaRapida" data-v="${x}" data-alvo="${alvo}" aria-pressed="${v === x}">${x ? brl(x) : 'Grátis'}</button>`).join('')}</div></div>`;
}
// marca o campo com problema e leva o dedo até ele
function marcarCampo(id) {
  const el = document.getElementById(id);
  if (el) { el.classList.add('erro'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus(); }
}
function faltaTaxa(alvo) {
  const d = destino(alvo);
  if (d.tipo !== 'delivery' || d.pago || lerTaxa(d.taxa) !== null) return false;
  toast(String(d.taxa ?? '').trim() ? `A taxa de entrega vai de R$ 0 a R$ ${TAXA_MAX}` : 'Escreva quanto cobrar da entrega');
  marcarCampo('taxa-' + alvo);
  return true;
}
// atualiza o total na tela enquanto digita a taxa (sem redesenhar e perder o teclado)
function pintarTotalCarrinho() {
  const c = S.carrinho, t = taxaCarrinho(c);
  document.querySelectorAll('[data-tot-car]').forEach(e => (e.textContent = brl(totalCarrinho(c))));
  document.querySelectorAll('[data-tot-det]').forEach(e => (e.textContent = c.tipo === 'delivery' ? `com entrega ${t ? brl(t) : 'grátis'}` : ''));
}
I.taxa = (d, el) => {
  destino(d.alvo).taxa = el.value;
  if (lerTaxa(el.value) !== null) el.classList.remove('erro');
  const v = lerTaxa(el.value);
  el.closest('.bloco-sheet')?.querySelectorAll('[data-a="taxaRapida"]').forEach(b => {
    const on = v === +b.dataset.v; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on);
  });
  pintarTotalCarrinho();
};
A.taxaRapida = d => { destino(d.alvo).taxa = taxaTxt(+d.v); repintarTopo(); };
// o nome do cliente é obrigatório: avisa e leva o dedo até o campo
function faltaNome(alvo) {
  if ((destino(alvo).cliente_nome || '').trim()) return false;
  toast('Escreva o nome do cliente');
  marcarCampo('nome-' + alvo);
  return true;
}
function sugestoes(alvo) {
  const c = destino(alvo), t = (c.cliente_nome || '').trim().toLowerCase();
  if (c.cliente_id) return `<span class="opcao sel">${svg('user', 'p')}${esc(c.cliente_nome)}</span>`;
  if (t.length < 2) return '';
  const n = normNome(c.cliente_nome);
  const achados = S.clientes.filter(x => normNome(x.nome).includes(n)).slice(0, 5);
  // nome que ainda não existe: um toque cadastra só com o nome
  const novo = !S.clientes.some(x => normNome(x.nome) === n)
    ? `<button class="opcao novo-cli" data-a="cliNovo" data-alvo="${alvo}">${svg('plus', 'p')}Cadastrar "${esc(c.cliente_nome.trim())}"</button>` : '';
  return achados.map(x => `<button class="opcao" data-a="cliEscolher" data-id="${x.id}" data-alvo="${alvo}">${svg('user', 'p')}${esc(x.nome)}</button>`).join('') + novo;
}
A.mesa = d => { Object.assign(destino(d.alvo), { mesa: d.m, tipo: 'local' }); repintarTopo(); };
A.delivery = d => { const x = destino(d.alvo); Object.assign(x, { mesa: '', tipo: 'delivery' }); aplicarTaxaCliente(x); repintarTopo(); };
I.cliNome = (d, el) => {
  Object.assign(destino(d.alvo), { cliente_nome: el.value, cliente_id: null });
  if (el.value.trim()) el.classList.remove('erro');
  const s = $('#sug-' + d.alvo); if (s) s.innerHTML = sugestoes(d.alvo);
  const dest = destino(d.alvo), campo = document.getElementById('taxa-' + d.alvo);
  if (campo && !String(dest.taxa ?? '').trim() && aplicarTaxaCliente(dest)) { campo.value = dest.taxa; I.taxa({ alvo: d.alvo }, campo); }
};
// nome do cliente sem acento, maiúscula nem espaço sobrando (para achar o mesmo cliente)
const normNome = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
// taxa de entrega guardada no cadastro do cliente (null = sem taxa cadastrada)
const taxaDoCliente = x => { if (!x || x.taxa_entrega == null || x.taxa_entrega === '') return null; const v = r2(+x.taxa_entrega); return Number.isFinite(v) && v >= 0 && v <= TAXA_MAX ? v : null; };
const clienteDe = d => (d.cliente_id && S.clientes.find(c => c.id === d.cliente_id)) || clientePorNome(d.cliente_nome);
// delivery + cliente com taxa no cadastro: já põe a taxa dele (dá para mudar na hora)
function aplicarTaxaCliente(d) {
  if (d.tipo !== 'delivery' || d.pago) return false;
  const t = taxaDoCliente(clienteDe(d));
  if (t === null) return false;
  d.taxa = taxaTxt(t); return true;
}
const clientePorNome = nome => { const n = normNome(nome); return n ? S.clientes.find(x => normNome(x.nome) === n) : null; };
A.cliNovo = async (d, el) => {
  const dest = destino(d.alvo), nome = (dest.cliente_nome || '').trim().replace(/\s+/g, ' ');
  if (nome.length < 2) return;
  el.disabled = true;
  let x = clientePorNome(nome);
  if (!x) { x = await db.insert('clientes', { nome }); S.clientes.push(x); toast(`${nome} cadastrado`); }
  Object.assign(dest, { cliente_id: x.id, cliente_nome: x.nome }); aplicarTaxaCliente(dest); repintarTopo();
};
A.cliEscolher = d => {
  const x = S.clientes.find(c => c.id === d.id);
  const dest = destino(d.alvo);
  Object.assign(dest, { cliente_id: x.id, cliente_nome: x.nome }); aplicarTaxaCliente(dest); repintarTopo();
};

// ---------- conferir e enviar ----------
A.revisar = () => abrirSheet(sheetCarrinho, { dinamica: true });
function sheetCarrinho() {
  const c = S.carrinho, total = totalCarrinho(c);
  const ok = c.itens.length > 0, n = c.itens.reduce((s, i) => s + i.qtd, 0);
  return `${cab('Conferir pedido', ok ? plural(n, 'item', 'itens') : '')}
    ${blocoDestino('carrinho')}
    <div class="bloco-sheet"><h4>Itens</h4>
      ${ok ? c.itens.map((it, ix) => itemEditavel(it, `data-alvo="carrinho" data-ix="${ix}"`)).join('') : vazio('cart', 'Nenhum item')}
      <button class="btn suave bloco" style="margin-top:8px" data-a="fechar">${svg('plus', 'p')}Pôr mais itens</button></div>
    <label class="campo"><span>Observação do pedido (opcional)</span>
      <input class="input" data-i="carObs" value="${esc(c.obs)}" placeholder="ex.: para viagem"></label>
    <div class="rodape-sheet">
      <div class="total-rodape"><span>Total<small data-tot-det>${c.tipo === 'delivery' ? `com entrega ${taxaCarrinho(c) ? brl(taxaCarrinho(c)) : 'grátis'}` : ''}</small></span><b data-tot-car>${brl(total)}</b></div>
      <button class="btn marca gg bloco" data-a="enviarPedido" ${ok ? '' : 'disabled'}>${svg('chef')}Enviar para a cozinha</button>
      ${tem('admin', 'caixa') ? `<button class="btn suave bloco" data-a="enviarPedido" data-receber="1" ${ok ? '' : 'disabled'}>Enviar e receber agora</button>` : ''}
    </div>`;
}
function itemEditavel(it, attrs, editavel = true, entrega = false) {
  return `<div class="item-ed ${it.entregue ? 'feito' : ''}">
    <div class="desc"><b>${esc(it.nome)}${it.novo ? '<span class="novo-tag">novo</span>' : ''}</b>
      ${it.opcoes?.length ? `<small>${opsTxt(it)}</small>` : ''}${it.obs ? `<small>Obs.: ${esc(it.obs)}</small>` : ''}
      <small class="preco-it"><b>${brl(it.preco * it.qtd)}</b>${it.qtd > 1 ? `<span class="cada"> · ${it.qtd} × ${brl(it.preco)}</span>` : ''}</small>
      ${entrega ? `<button class="pill-ent ${it.entregue ? 'on' : ''}" data-a="itemEntregue" ${attrs} aria-pressed="${!!it.entregue}">${svg('check', 'p')}${it.entregue ? 'Entregue' : 'Marcar entregue'}</button>` : ''}</div>
    ${editavel ? passo('itemQtd', it.qtd, attrs) : `<span class="forte">${it.qtd}×</span>`}
  </div>`;
}
I.carObs = (d, el) => { S.carrinho.obs = el.value; };
A.itemQtd = async d => {
  const ix = +d.ix, delta = +d.d;
  if (d.alvo === 'carrinho') {
    const it = S.carrinho.itens[ix]; if (!it) return;
    if (it.qtd + delta < 1) { S.carrinho.itens.splice(ix, 1); render(); repintarDinamicas(); return; }
    it.qtd += delta; render(); repintarDinamicas();
  } else {
    const p = pedido(d.alvo); const it = p.itens[ix];
    if (it.qtd + delta < 1) return removerItem(p, ix);
    const chave = JSON.stringify([it.produto_id, it.nome, it.opcoes, it.obs]);
    await alterarItens(d.alvo, (itens, atual) => {
      // acha o mesmo item na versão mais nova (outro garçom pode ter mexido na lista)
      const k = itens[ix] && JSON.stringify([itens[ix].produto_id, itens[ix].nome, itens[ix].opcoes, itens[ix].obs]) === chave ? ix
        : itens.findIndex(i => JSON.stringify([i.produto_id, i.nome, i.opcoes, i.obs]) === chave);
      if (k < 0 || itens[k].qtd + delta < 1) return;
      itens[k].qtd += delta;
      if (delta > 0 && atual.status !== 'novo') itens[k].novo = true;
    }, delta > 0);
  }
};
async function removerItem(p, ix) {
  if (!confirm(`Tirar "${p.itens[ix].nome}" da comanda?`)) return;
  if (p.itens.length === 1) {
    if (confirm('Era o último item. Cancelar a comanda inteira?')) await cancelarPedido(p, false);
    return;
  }
  const chave = JSON.stringify([p.itens[ix].produto_id, p.itens[ix].nome, p.itens[ix].opcoes, p.itens[ix].obs]);
  await alterarItens(p.id, itens => {
    const k = itens.findIndex(i => JSON.stringify([i.produto_id, i.nome, i.opcoes, i.obs]) === chave);
    if (k >= 0) itens.splice(k, 1);
  });
}
A.enviarPedido = async (d, el) => {
  const c = S.carrinho;
  if (!c.itens.length || faltaNome('carrinho') || faltaTaxa('carrinho')) return;
  el.disabled = true;
  const taxa = taxaCarrinho(c), total = totalCarrinho(c);
  if (!c.cliente_id) { const x = clientePorNome(c.cliente_nome); if (x) c.cliente_id = x.id; }
  const p = await db.insert('pedidos', {
    cliente_id: c.cliente_id, cliente_nome: (c.cliente_nome || '').trim(), mesa: (c.mesa || '').trim(), obs: (c.obs || '').trim(),
    tipo: c.tipo || 'local', endereco: '', entrega: c.tipo === 'delivery' ? 'aguardando' : null,
    taxa_entrega: taxa, itens: c.itens, status: 'novo', criado_por: S.me.nome || S.me.username, subtotal: total, total,
  });
  criadasAqui.add(p.id);
  S.pedidos.push(p);
  S.carrinho = novoCarrinho();
  await fecharTodas(); render();
  toast(`${tituloTxt(p)} enviado para a cozinha`);
  if (d.receber) A.cobrar({ id: p.id, cozinha: true });
  else if (p.tipo === 'delivery') perguntarCadastroDelivery(p);
};
// 1º delivery de quem não tem cadastro (ou cadastro sem taxa): pergunta se quer guardar o cliente e a taxa
function perguntarCadastroDelivery(p) {
  const nome = (p.cliente_nome || '').trim().replace(/\s+/g, ' ');
  if (nome.length < 2) return;
  const x = (p.cliente_id && S.clientes.find(c => c.id === p.cliente_id)) || clientePorNome(nome);
  if (x && taxaDoCliente(x) !== null) return;
  if (x && !x.teste && S.sistema?.modo_teste) return;
  S.cadDeliv = { nome, id: x?.id || null, taxa: taxaTxt(+p.taxa_entrega || 0) };
  abrirSheet(() => `${cab(x ? 'Guardar a taxa no cadastro?' : 'Cadastrar este cliente?', `Primeiro delivery de ${esc(nome)}`)}
    <form data-f="cadDeliv">
      <p style="margin:0 2px 12px">${x ? `${esc(nome)} já está cadastrado, mas sem taxa de entrega.` : `${esc(nome)} ainda não tem cadastro.`} Na próxima vez, a taxa já vem preenchida.</p>
      <label class="campo"><span>Nome</span><input class="input" name="nome" value="${esc(nome)}" ${x ? 'readonly' : ''} autocapitalize="words" required></label>
      <label class="campo"><span>Taxa de entrega dele (de R$ 0 a R$ ${TAXA_MAX})</span>
        <div class="campo-rs"><span aria-hidden="true">R$</span><input class="input" name="taxa" value="${esc(S.cadDeliv.taxa)}" inputmode="decimal" placeholder="0,00"></div></label>
      <button class="btn marca gg bloco" type="submit">${svg('check')}${x ? 'Guardar taxa' : 'Cadastrar'}</button>
      <button class="btn fantasma bloco" type="button" data-a="fechar" style="margin-top:6px">Agora não</button></form>`);
}
F.cadDeliv = async f => {
  const c = S.cadDeliv; if (!c) return;
  const taxa = f.taxa.value.trim() ? lerTaxa(f.taxa.value) : 0; // em branco = grátis
  if (taxa === null) { toast(`A taxa de entrega vai de R$ 0 a R$ ${TAXA_MAX}`, true); f.taxa.focus(); return; }
  const nome = f.nome.value.trim().replace(/\s+/g, ' '); if (nome.length < 2) return;
  const ja = c.id ? S.clientes.find(x => x.id === c.id) : clientePorNome(nome);
  if (ja && !ja.teste && travadoNoTeste('um cliente de verdade')) return;
  if (ja) await db.update('clientes', ja.id, { taxa_entrega: taxa });
  else await db.insert('clientes', { nome, taxa_entrega: taxa });
  await carregar('clientes'); S.cadDeliv = null; fecharSheet(); render();
  toast(ja ? `Taxa de ${nome} guardada: ${taxa ? brl(taxa) : 'grátis'}` : `${nome} cadastrado com taxa ${taxa ? brl(taxa) : 'grátis'}`);
};

// ---------- alterações em pedidos ----------
async function salvarPedido(id, patch, cond) {
  const novo = await db.update('pedidos', id, patch, cond);
  [S.pedidos, S.pedidosCaixa].forEach(l => { const i = l.findIndex(p => p.id === id); if (i >= 0) l[i] = novo; });
  if (!S.pedidos.some(p => p.id === id)) S.pedidos.push(novo);
  atualizarTela();
  return novo;
}
// Vários garçons podem mexer na mesma comanda ao mesmo tempo. Cada gravação confere a versão:
// se outra pessoa salvou antes, busca a comanda de novo e refaz a mudança em cima da versão nova.
async function mudarPedido(id, fazer) {
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const p = tentativa ? await db.pedido(id) : pedido(id);
    if (!p) throw new Error('Comanda não encontrada');
    const patch = fazer(p);
    if (!patch) return p;
    try { return await salvarPedido(id, patch, { versao: p.versao || 0 }); }
    catch (e) { if (e.message !== 'CONFLITO') throw e; }
  }
  await carregar('pedidos'); atualizarTela();
  throw new Error('Outra pessoa estava mexendo nessa comanda. Confira e tente de novo.');
}
async function alterarItens(id, fn, adicionou = false) {
  return mudarPedido(id, p => {
    if (!emAberto(p)) throw new Error(p.pago ? 'Comanda já paga. Cancele o recebimento antes de mexer.' : 'Comanda cancelada');
    const itens = clone(p.itens); fn(itens, p);
    const sub = r2(soma(itens) + taxaDe(p));
    const patch = { itens, subtotal: sub, total: sub };
    if (adicionou && ['pronto', 'entregue'].includes(p.status)) Object.assign(patch, { status: 'novo', entregue_em: null, entregue_por: null, pronto_em: null });
    return patch;
  });
}
async function cancelarPedido(p, perguntar = true) {
  if (p.pago) { toast('Comanda paga. Cancele o recebimento primeiro.', true); return; }
  if (perguntar && !confirm(`Cancelar a comanda ${tituloTxt(p)} (#${p.numero})?`)) return;
  await salvarPedido(p.id, { status: 'cancelado', cancelado_em: agoraISO(), cancelado_por: S.me.nome });
  S.sel.delete(p.id);
  await fecharTodas(); render();
  toast(`Comanda #${p.numero} cancelada`);
}
A.cancelarPedido = d => cancelarPedido(pedido(d.id));
// status geral acompanha os itens: todos entregues = comanda entregue
function statusPelosItens(p, itens) {
  if (p.status === 'cancelado') return {};
  const todos = itens.length && itens.every(i => i.entregue);
  if (todos && p.status !== 'entregue') return { status: 'entregue', entregue_em: agoraISO(), entregue_por: S.me.nome };
  if (!todos && p.status === 'entregue') return { status: 'pronto', entregue_em: null, entregue_por: null };
  return {};
}
// comanda recebida no caixa = tudo entregue: sai da cozinha. Cada item que o pagamento marcou guarda
// como a cozinha estava (pago_marcou), para voltar igual se o recebimento for cancelado
function entregarAoPagar(p) {
  if (p.status === 'cancelado') return {};
  const cozinha = !(p.status === 'entregue' && p.itens.every(i => i.entregue));
  const entrega = ehDelivery(p) && p.entrega !== 'concluida'; // delivery pago = entregue ao cliente
  if (!cozinha && !entrega) return {};
  const antes = naCozinha(p) ? p.status : 'pronto';
  const patch = { itens: p.itens.map(i => ({ ...(cozinha && !i.entregue ? { ...i, entregue: true, pago_marcou: antes } : i),
    ...(entrega ? { pago_entrega: p.entrega || 'aguardando' } : {}) })) };
  if (cozinha) Object.assign(patch, { status: 'entregue', entregue_em: agoraISO(), entregue_por: S.me.nome });
  if (entrega) Object.assign(patch, { entrega: 'concluida', concluido_em: agoraISO() });
  return patch;
}
function voltarParaCozinha(p) {
  if (p.status === 'cancelado') return {};
  const marcados = (p.itens || []).filter(i => i.pago_marcou);
  const ent = (p.itens || []).find(i => i.pago_entrega)?.pago_entrega;
  if (!marcados.length && !ent) return {};
  const patch = { itens: p.itens.map(i => { const { pago_marcou, pago_entrega, ...r } = i; return pago_marcou ? { ...r, entregue: false } : r; }) };
  if (marcados.length) {
    const antes = ['novo', 'preparo', 'pronto'].includes(marcados[0].pago_marcou) ? marcados[0].pago_marcou : 'pronto';
    Object.assign(patch, { status: antes, entregue_em: null, entregue_por: null, ...(antes === 'pronto' ? {} : { pronto_em: null }) });
  }
  if (ent) Object.assign(patch, { entrega: ['aguardando', 'saiu'].includes(ent) ? ent : 'aguardando', concluido_em: null });
  return patch;
}
A.entregar = async d => {
  const p = await mudarPedido(d.id, x => ({ itens: x.itens.map(i => ({ ...i, entregue: true, novo: false })), status: 'entregue', entregue_em: agoraISO(), entregue_por: S.me.nome }));
  toast(`${tituloTxt(p)}: tudo entregue`);
};
A.itemEntregue = async d => {
  const p0 = pedido(d.alvo); if (!p0 || p0.status === 'cancelado') return;
  const alvo = p0.itens[+d.ix]; if (!alvo) return;
  const quero = !alvo.entregue, chave = JSON.stringify([alvo.produto_id, alvo.nome, alvo.opcoes, alvo.obs]);
  await mudarPedido(p0.id, p => {
    if (p.status === 'cancelado') return null;
    const itens = clone(p.itens);
    const it = itens[+d.ix] && JSON.stringify([itens[+d.ix].produto_id, itens[+d.ix].nome, itens[+d.ix].opcoes, itens[+d.ix].obs]) === chave ? itens[+d.ix]
      : itens.find(i => JSON.stringify([i.produto_id, i.nome, i.opcoes, i.obs]) === chave);
    if (!it) return null;
    it.entregue = quero; if (quero) it.novo = false;
    return { itens, ...statusPelosItens(p, itens) };
  });
};
A.etapa = async d => {
  const p = await mudarPedido(d.id, p => {
    const patch = { entrega: d.e };
    if (d.e === 'saiu') patch.saiu_em = agoraISO();
    if (d.e === 'concluida') Object.assign(patch, { concluido_em: agoraISO(), itens: p.itens.map(i => ({ ...i, entregue: true, novo: false })), status: 'entregue', entregue_em: agoraISO(), entregue_por: S.me.nome });
    if (d.e !== 'concluida' && p.entrega === 'concluida') Object.assign(patch, { concluido_em: null, ...statusPelosItens(p, p.itens.map(i => ({ ...i, entregue: false }))), itens: p.itens.map(i => ({ ...i, entregue: false })) });
    return patch;
  });
  toast(`${tituloTxt(p)}: ${ENTREGA[d.e]}`);
};
A.restaurar = async d => {
  const p = pedido(d.id);
  if (!recemExcluida(p)) { toast('Passou de 30 minutos: essa comanda não volta mais', true); return; }
  const status = p.itens.length && p.itens.every(i => i.entregue) ? 'entregue' : 'novo';
  await salvarPedido(p.id, { status, cancelado_em: null, cancelado_por: null });
  toast(`${tituloTxt(p)} voltou para as comandas abertas`);
};
A.excluirComanda = async d => {
  const p = pedido(d.id);
  if (p.pago) { toast('Essa comanda já foi paga. O caixa precisa desfazer o recebimento antes.', true); return; }
  if (!confirm(`Excluir a comanda ${tituloTxt(p)} (#${p.numero})? Ela sai da lista e da cozinha.`)) return;
  await cancelarPedido(p, false);
};

// ---------- comanda (abrir / editar) ----------
A.abrirComanda = d => { if (S.novasCx.delete(d.id)) { tituloAviso(); setTimeout(() => S.sheets.length <= 1 && render(), 0); } S.comandaId = d.id; abrirSheet(sheetComanda, { dinamica: true }); };
function sheetComanda() {
  const p = pedido(S.comandaId);
  if (!p) return cab('Comanda') + vazio('info', 'Comanda não encontrada');
  const ed = emAberto(p);
  const vivo = p.status !== 'cancelado';
  const caixa = tem('admin', 'caixa');
  const n = p.itens.length;
  return `${cab(titulo(p), subtitulo(p))}
    <div class="linha-btns" style="margin-bottom:14px;align-items:center">${estado(p)}${p.pago ? '<span class="estado e-pago">Pago</span>' : ''}${chipDelivery(p)}
      ${vivo ? `<button class="btn peq suave" style="flex:none;margin-left:auto" data-a="mudarDestino" data-id="${p.id}">${svg('pencil', 'p')}Mudar</button>` : ''}</div>
    ${ehDelivery(p) && vivo ? `<div class="bloco-sheet"><h4>Entrega ${p.endereco ? `<small>${esc(p.endereco)}</small>` : ''}</h4>
      <div class="etapas">${Object.entries(ENTREGA).map(([k, nome]) => `<button class="etapa ${(p.entrega || 'aguardando') === k ? 'sel' : ''}" data-a="etapa" data-id="${p.id}" data-e="${k}" aria-pressed="${(p.entrega || 'aguardando') === k}">${nome}${k === 'saiu' && p.saiu_em ? `<small>${hora(p.saiu_em)}</small>` : k === 'concluida' && p.concluido_em ? `<small>${hora(p.concluido_em)}</small>` : ''}</button>`).join('')}</div></div>` : ''}
    <div class="bloco-sheet"><h4>Itens ${vivo && n > 1 ? '<small>marque o que já foi entregue</small>' : ''}</h4>
      ${p.itens.map((it, ix) => itemEditavel(it, `data-alvo="${p.id}" data-ix="${ix}"`, ed, vivo)).join('')}
      ${ed ? `<button class="btn suave bloco" style="margin-top:8px" data-a="addNaComanda" data-id="${p.id}">${svg('plus', 'p')}Pôr item</button>` : ''}</div>
    ${p.obs ? `<div class="obs" style="margin-bottom:14px">${svg('note', 'p')}${esc(p.obs)}</div>` : ''}
    ${p.pago && p.desconto ? `<div class="total-linha"><span>Subtotal</span><span>${brl(p.subtotal)}</span></div>
      <div class="total-linha"><span>Desconto</span><span>− ${brl(p.desconto)}</span></div>` : ''}
    ${ehDelivery(p) ? `<div class="total-linha"><span>Taxa de entrega</span><span>${taxaDe(p) ? brl(taxaDe(p)) : 'Grátis'}</span></div>` : ''}
    <div class="total-linha grande"><span>Total</span><span>${brl(p.pago ? p.total : p.subtotal)}</span></div>
    ${p.pago ? `<p class="muted pequeno">Recebido às ${hora(p.pago_em)} · ${(p.pagamentos || []).map(x => FORMAS[x.forma][1] + ' ' + brl(x.valor)).join(' + ')}${p.troco ? ' · troco ' + brl(p.troco) : ''}${p.pagamento_grupo ? ' · recebida junto com outras' : ''}</p>` : ''}
    <div class="rodape-sheet">
      ${emAberto(p) && caixa ? `<button class="btn verde gg bloco" data-a="cobrar" data-id="${p.id}">Receber ${brl(p.subtotal)}</button>` : ''}
      <div class="linha-btns">
        ${vivo && p.status !== 'entregue' && n ? `<button class="btn suave" data-a="entregar" data-id="${p.id}">${svg('check', 'p')}Tudo entregue</button>` : ''}
        <button class="btn suave" data-a="comanda" data-id="${p.id}">${svg('printer', 'p')}Imprimir</button>
        ${p.pago && caixa ? `<button class="btn perigo" data-a="cancelarBaixa" data-id="${p.id}">${svg('undo', 'p')}Cancelar venda</button>` : ''}
        ${emAberto(p) ? `<button class="btn perigo" data-a="excluirComanda" data-id="${p.id}">${svg('trash', 'p')}Excluir</button>` : ''}
        ${recemExcluida(p) ? `<button class="btn verde" data-a="restaurar" data-id="${p.id}">${svg('undo', 'p')}Voltar comanda</button>` : ''}
      </div>
    </div>`;
}
A.addNaComanda = d => { S.cat = ''; S.buscaProd = ''; abrirSheet(() => {
  const p = pedido(d.id);
  const q = {}; p.itens.forEach(i => (q[i.produto_id] = (q[i.produto_id] || 0) + i.qtd));
  return `${cab(`Pôr em ${titulo(p)}`, `Total agora ${brl(p.subtotal)}`)}
    ${seletorProdutos(p.id)}
    <div class="rodape-sheet"><button class="btn sol gg bloco" data-a="fechar">${svg('check')}Pronto</button></div>`;
}, { dinamica: true }); };

A.mudarDestino = d => {
  const p = pedido(d.id);
  S.dest = { id: p.id, mesa: p.mesa || '', cliente_nome: p.cliente_nome || '', cliente_id: p.cliente_id || null, tipo: p.tipo || 'local', endereco: p.endereco || '',
    taxa: ehDelivery(p) && p.taxa_entrega != null ? taxaTxt(p.taxa_entrega) : '', pago: !!p.pago };
  abrirSheet(() => `${cab('Tipo e cliente', `Comanda #${p.numero}`)}${blocoDestino('dest')}
    <div class="rodape-sheet"><button class="btn marca gg bloco" data-a="salvarDestino">Salvar</button></div>`);
};
A.salvarDestino = async () => {
  const d = S.dest;
  if (faltaNome('dest') || faltaTaxa('dest')) return;
  const deliv = d.tipo === 'delivery';
  await mudarPedido(d.id, p => {
    const patch = { mesa: deliv ? '' : d.mesa.trim(), cliente_nome: d.cliente_nome.trim(), cliente_id: d.cliente_id,
      tipo: d.tipo, entrega: deliv ? (p.entrega || 'aguardando') : null };
    if (p.pago) {
      // comanda paga: o valor recebido não muda, então a taxa também não
      if (deliv !== ehDelivery(p) && taxaDe(p)) throw new Error('Comanda já paga com taxa de entrega. Cancele o recebimento para mudar o tipo.');
      return patch;
    }
    const taxa = deliv ? lerTaxa(d.taxa) : 0, sub = r2(soma(p.itens) + taxa);
    return Object.assign(patch, { taxa_entrega: taxa, subtotal: sub, total: sub });
  });
  fecharSheet(); toast('Comanda atualizada');
};

// ---------- imprimir / WhatsApp ----------
function textoComanda(p) {
  const l = [`*COMANDA #${p.numero}*`, dataHora(p.criado_em)];
  if (ehDelivery(p)) l.push('*DELIVERY*');
  if (p.mesa) l.push(`Mesa: ${p.mesa}`);
  if (p.cliente_nome) l.push(`Cliente: ${p.cliente_nome}`);
  if (ehDelivery(p) && p.endereco) l.push(`Endereço: ${p.endereco}`);
  l.push('');
  p.itens.forEach(it => {
    l.push(`${it.qtd}x ${it.nome}${it.novo ? ' [NOVO]' : ''}`);
    (it.opcoes || []).forEach(o => l.push(`   - ${o.nome}`));
    if (it.obs) l.push(`   Obs: ${it.obs}`);
  });
  if (p.obs) l.push('', `OBS: ${p.obs}`);
  if (ehDelivery(p)) l.push('', `Taxa de entrega: ${taxaDe(p) ? brl(taxaDe(p)) : 'grátis'}`, `*Total: ${brl(p.pago ? p.total : p.subtotal)}*`);
  return l.join('\n');
}
A.comanda = d => {
  const p = pedido(d.id); S.comandaTxt = p.id;
  abrirSheet(() => {
    const t = textoComanda(pedido(S.comandaTxt));
    return `${cab('Imprimir ou enviar', `${titulo(p)} · #${p.numero}`)}
      <pre class="cartao" style="white-space:pre-wrap;font:15px/1.45 ui-monospace,Consolas,monospace;margin:0;padding:14px 16px">${esc(t.replace(/\*/g, ''))}</pre>
      <div class="rodape-sheet"><div class="linha-btns">
        <a class="btn verde" href="https://wa.me/?text=${encodeURIComponent(t)}" target="_blank" rel="noopener">${svg('message', 'p')}WhatsApp</a>
        <button class="btn suave" data-a="copiarComanda">${svg('copy', 'p')}Copiar</button>
        <button class="btn suave" data-a="imprimirComanda">${svg('printer', 'p')}Imprimir</button>
      </div></div>`;
  }, { dinamica: true });
};
A.copiarComanda = async () => {
  const t = textoComanda(pedido(S.comandaTxt)).replace(/\*/g, '');
  try { await navigator.clipboard.writeText(t); toast('Comanda copiada'); }
  catch { toast('Não foi possível copiar', true); }
};
A.imprimirComanda = () => {
  const p = pedido(S.comandaTxt);
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
  <title>Comanda #${p.numero}</title><style>
  @page { size: 72mm auto; margin: 2mm; } body { font: 14px/1.35 ui-monospace, monospace; width: 68mm; margin: 0 auto; color: #000; }
  h1 { font-size: 22px; margin: 0 0 4px; text-align: center; } .c { text-align: center; } hr { border: 0; border-top: 1px dashed #000; margin: 6px 0; }
  .i { margin-top: 6px; font-weight: bold; font-size: 16px; } .o { padding-left: 12px; } .n { background: #000; color: #fff; padding: 0 3px; }
  </style></head><body>
  <h1>COMANDA #${p.numero}</h1><div class="c">${dataHora(p.criado_em)}</div>
  ${ehDelivery(p) ? '<h1>DELIVERY</h1>' : ''}${p.mesa ? `<div>Mesa: <b>${esc(p.mesa)}</b></div>` : ''}${p.cliente_nome ? `<div>Cliente: <b>${esc(p.cliente_nome)}</b></div>` : ''}${ehDelivery(p) && p.endereco ? `<div>Endereço: <b>${esc(p.endereco)}</b></div>` : ''}<hr>
  ${p.itens.map(it => `<div class="i">${it.qtd}x ${esc(it.nome)} ${it.novo ? '<span class="n">NOVO</span>' : ''}</div>
    ${(it.opcoes || []).map(o => `<div class="o">- ${esc(o.nome)}</div>`).join('')}${it.obs ? `<div class="o">Obs: ${esc(it.obs)}</div>` : ''}`).join('')}
  ${p.obs ? `<hr><div><b>OBS:</b> ${esc(p.obs)}</div>` : ''}<hr>
  ${ehDelivery(p) ? `<div>Taxa de entrega: <b>${taxaDe(p) ? brl(taxaDe(p)) : 'grátis'}</b></div><div class="i">Total: ${brl(p.pago ? p.total : p.subtotal)}</div><hr>` : ''}
  </body></html>`;
  const w = window.open('', '_blank');
  if (w) { w.document.write(html); w.document.close(); w.focus(); setTimeout(() => w.print(), 300); }
  else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([html.replace('</body>', '<script>onload = () => print()<\/script></body>')], { type: 'text/html' }));
    a.download = `comanda-${p.numero}.html`; a.click();
    toast('Arquivo da comanda baixado');
  }
};

// ============================================================
//  Tela: Comandas
// ============================================================
VIEWS.pedidos = () => {
  const hoje = hojeStr();
  const filtros = {
    abertas: ['Abertas', emAberto],
    entregar: ['A entregar', p => naCozinha(p)],
    delivery: ['Delivery', p => ehDelivery(p) && p.status !== 'cancelado' && p.entrega !== 'concluida'],
    hoje: ['Todas de hoje', p => p.dia === hoje && (p.status !== 'cancelado' || recemExcluida(p))],
    excluidas: ['Excluídas', recemExcluida],
  };
  if (!filtros[S.filtroPedidos]) S.filtroPedidos = 'abertas';
  const [, fn] = filtros[S.filtroPedidos];
  let lista = S.pedidos.filter(fn);
  if (S.filtroPedidos === 'hoje') lista = [...lista].reverse();
  return `<div class="cabeca cabeca-acao"><h2>Comandas</h2>
      <button class="btn marca gg" data-a="novaComanda">${svg('plus')}Nova comanda</button></div>
    <div class="pilulas">${Object.entries(filtros).map(([k, [nome, f]]) =>
      `<button class="pilula-btn ${k === S.filtroPedidos ? 'sel' : ''}" data-a="filtroPed" data-k="${k}">${nome}<span class="q">${S.pedidos.filter(f).length}</span></button>`).join('')}</div>
    ${lista.length ? `<div class="cmds">${lista.map(p => linhaComanda(p)).join('')}</div>` : vazio('receipt', 'Nenhuma comanda aqui')}`;
};
A.filtroPed = d => { S.filtroPedidos = d.k; render(); };

// ============================================================
//  Tela: Cozinha
// ============================================================
VIEWS.cozinha = () => {
  const fila = S.pedidos.filter(p => ['novo', 'preparo'].includes(p.status));
  const prontos = S.pedidos.filter(p => p.status === 'pronto');
  const ticket = p => {
    const n = nivelAtraso(p);
    return `<article class="ticket st-${p.status} ${n ? 'atr-' + n[1] : ''}">
      <div class="cab-t"><span class="numero">#${p.numero}</span>
        <div class="ident"><b>${titulo(p)}${ehDelivery(p) ? ' · Delivery' : ''}</b><span>${p.mesa && p.cliente_nome ? esc(p.cliente_nome) + ' · ' : ''}${hora(p.criado_em)} · ${STATUS[p.status][0]}</span></div>
        ${p.status === 'pronto' ? `<span class="tempo">${svg('clock', 'p')}${tempoTxt(Math.max(0, Math.floor((new Date(p.pronto_em || p.criado_em) - new Date(p.criado_em)) / 60000)))}</span>` : seloTempo(p)}</div>
      <ul>${p.itens.map((it, ix) => `<li class="${it.entregue ? 'feito' : ''}"><span class="q">${it.qtd}×</span><span class="txt">${esc(it.nome)}${it.novo ? '<span class="novo-tag">novo</span>' : ''}
        ${(it.opcoes || []).map(o => `<span class="op ${/^sem /i.test(o.nome) ? 'tira' : ''}">${esc(o.nome)}</span>`).join('')}
        ${it.obs ? `<span class="op">Obs.: ${esc(it.obs)}</span>` : ''}</span>
        <button class="ent-item ${it.entregue ? 'on' : ''}" data-a="itemEntregue" data-alvo="${p.id}" data-ix="${ix}" aria-pressed="${!!it.entregue}"
          aria-label="${esc(it.qtd + ' ' + it.nome)}: ${it.entregue ? 'entregue, toque para desfazer' : 'marcar como entregue'}">${svg('check', 'p')}${it.entregue ? 'Entregue' : 'Entregar'}</button></li>`).join('')}</ul>
      ${p.obs ? `<div class="obs">${svg('note', 'p')}${esc(p.obs)}</div>` : ''}
      <div class="rodape-t">
        ${p.status === 'novo' ? `<button class="btn sol gg bloco" data-a="iniciar" data-id="${p.id}">${svg('flame')}Começar a fazer</button>` : ''}
        ${p.status === 'preparo' ? `<button class="btn verde gg bloco" data-a="pronto" data-id="${p.id}">${svg('bell')}Está pronto</button>` : ''}
        ${p.status === 'pronto' ? `<p class="muted pequeno" style="margin:0">Pronto às ${hora(p.pronto_em)} · esperando o garçom levar</p>` : ''}
      </div></article>`;
  };
  return `<div class="cabeca"><h2>Cozinha</h2><span class="muted">${plural(fila.length, 'na fila', 'na fila')}</span></div>
    ${fila.length ? `<div class="fila">${fila.map(ticket).join('')}</div>` : vazio('checkCircle', 'Nenhum pedido na fila', 'Os pedidos novos aparecem aqui com um aviso sonoro.')}
    ${prontos.length ? `<h3 class="subtitulo">Prontos, esperando entrega <span class="conta">${prontos.length}</span></h3><div class="fila">${prontos.map(ticket).join('')}</div>` : ''}`;
};
A.iniciar = async d => { await salvarPedido(d.id, { status: 'preparo' }); };
A.pronto = async d => {
  const p = await mudarPedido(d.id, x => ({ status: 'pronto', pronto_em: agoraISO(), itens: x.itens.map(i => ({ ...i, novo: false })) }));
  toast(`#${p.numero} pronto`);
};

// ============================================================
//  Tela: Caixa
// ============================================================
function resumoCaixa(peds, trocoInicial) {
  const f = { dinheiro: 0, pix: 0, credito: 0, debito: 0 };
  let total = 0, descontos = 0, entregas = 0;
  const grupos = new Set();
  peds.forEach(p => {
    total += +p.total; descontos += +p.desconto; entregas += taxaDe(p);
    (p.pagamentos || []).forEach(x => (f[x.forma] = (f[x.forma] || 0) + +x.valor));
    f.dinheiro -= +p.troco || 0;
    grupos.add(p.pagamento_grupo || p.id);
  });
  Object.keys(f).forEach(k => (f[k] = r2(f[k])));
  return { vendas: grupos.size, total: r2(total), descontos: r2(descontos), entregas: r2(entregas), formas: f,
    troco_inicial: r2(trocoInicial), esperado_dinheiro: r2(+trocoInicial + f.dinheiro) };
}
VIEWS.caixa = () => {
  const cx = caixaAberto();
  const abertas = S.pedidos.filter(emAberto);
  [...S.sel].forEach(id => { if (!abertas.some(p => p.id === id)) S.sel.delete(id); });
  if (abertas.length < 2 && S.juntar && !S.sel.size) S.juntar = false;
  const r = cx ? resumoCaixa(S.pedidosCaixa, cx.troco_inicial) : null;
  const pagas = S.pedidosCaixa.filter(p => p.pago && p.pago_em).sort((a, b) => b.pago_em.localeCompare(a.pago_em));
  const excluidas = S.pedidos.filter(recemExcluida);
  return `<div class="caixa-topo">${cx ? `<div class="faixa-caixa"><span class="ponto"></span>
        <button class="info" data-a="resumoCaixa"><span><small>Aberto desde ${hora(cx.aberto_em)}</small><b>${brl(r.total)}</b></span></button>
        <button class="btn peq suave so-ico" data-a="contarDinheiro" aria-label="Calculadora de dinheiro" title="Contar dinheiro">${svg('calc')}</button>
        <button class="btn peq suave" data-a="fecharCaixa">${svg('lock', 'p')}Fechar</button></div>`
    : `<div class="faixa-caixa fechado"><span class="ponto"></span>
        <span class="info"><span>Caixa fechado <small>abra para receber</small></span></span>
        <button class="btn peq suave so-ico" data-a="contarDinheiro" aria-label="Calculadora de dinheiro" title="Contar dinheiro">${svg('calc')}</button>
        <button class="btn peq verde" data-a="abrirCaixa">Abrir caixa</button></div>`}
    <button class="btn marca gg bloco" data-a="novaComanda">${svg('plus')}Nova comanda</button></div>
    ${cx ? `<button class="parcial" data-a="resumoCaixa" aria-label="Ver o pré-fechamento do caixa">
      ${Object.entries(FORMAS).map(([f, [ic, n]]) => `<span class="${r.formas[f] ? '' : 'zero'}">${svg(ic, 'p')}<small>${n}</small><b>${brl(r.formas[f] || 0)}</b></span>`).join('')}</button>` : ''}
    <div class="cabeca" style="margin-top:20px"><h2 style="font-size:20px">Comandas abertas <span class="conta">${abertas.length}</span></h2>
      ${abertas.length > 1 && !S.juntar ? `<button class="btn peq suave" data-a="juntar">${svg('layers', 'p')}Juntar</button>` : ''}</div>
    ${S.juntar ? `<div class="aviso-juntar">${svg('layers')}<span>Toque nas comandas que vão ser pagas juntas</span>
      <button class="btn peq fantasma" data-a="sairJuntar">Cancelar</button></div>` : ''}
    ${abertas.length ? `<div class="cmds">${(S.juntar ? abertas : [...abertas.filter(p => ehNova(p.id)), ...abertas.filter(p => !ehNova(p.id))]).map(p => linhaComanda(p, { juntar: S.juntar })).join('')}</div>`
      : vazio('checkCircle', 'Nenhuma comanda aberta', 'Tudo recebido por aqui.')}
    ${cx && pagas.length ? `<h3 class="subtitulo">Recebidas neste caixa <span class="conta">${pagas.length}</span></h3>
      <div class="lista-c">${pagas.map(p => `<div class="linha-c venda">
        <button class="abrir" data-a="abrirComanda" data-id="${p.id}"><span class="meio"><b>${titulo(p)}</b><span>#${p.numero} · ${hora(p.pago_em)} · ${(p.pagamentos || []).map(x => FORMAS[x.forma][1]).join(' + ')}${p.pagamento_grupo ? ' · junto' : ''}</span></span>
        <span class="fim">${brl(p.total)}</span></button>
        <button class="btn peq suave" data-a="editarVenda" data-id="${p.id}" aria-label="Editar venda de ${esc(tituloTxt(p))}">${svg('pencil', 'p')}Editar</button>
        <button class="btn peq perigo" data-a="cancelarBaixa" data-id="${p.id}" aria-label="Cancelar venda de ${esc(tituloTxt(p))}">${svg('undo', 'p')}Cancelar</button></div>`).join('')}</div>` : ''}
    ${excluidas.length ? `<h3 class="subtitulo">Excluídas hoje <span class="conta">${excluidas.length}</span></h3>
      <p class="muted pequeno" style="margin:-4px 2px 10px">Toque para ver. Dá para voltar a comanda em até 30 minutos; depois ela some daqui.</p>
      <div class="cmds">${excluidas.map(p => linhaComanda(p)).join('')}</div>` : ''}
`;
};
// ============================================================
//  Tela: Conferência (caixas já fechados)
// ============================================================
VIEWS.conferencia = () => {
  const anteriores = S.cxBusca ? (S.cxBusca.lista || []).filter(c => c.fechado_em) : S.caixas.filter(c => c.fechado_em).slice(0, 20);
  return `<div class="cabeca-cx"><h2>Conferência</h2>
      <label class="busca-data">${svg('calendar', 'p')}<input class="input" type="date" max="${hojeStr()}" value="${S.cxBusca?.dia || ''}" data-c="cxDia" aria-label="Buscar caixa pela data"></label>
      ${S.cxBusca ? `<button class="btn peq fantasma" data-a="cxLimpar">Ver últimos</button>` : ''}</div>
      ${S.cxBusca ? '' : '<p class="muted pequeno" style="margin:-4px 2px 10px">Caixas já fechados: toque para ver o resumo, conferir, imprimir ou enviar. Para achar um caixa antigo, escolha a data.</p>'}
      ${S.cxBusca ? `<p class="muted pequeno" style="margin:-4px 2px 10px">${S.cxBusca.carregando ? 'Procurando…' : anteriores.length ? `Caixas abertos em ${dataCurta(new Date(S.cxBusca.dia + 'T12:00'))}` : `Nenhum caixa aberto em ${dataCurta(new Date(S.cxBusca.dia + 'T12:00'))}.`}</p>` : ''}
      <div class="lista-c">${anteriores.map(c => {
        const sit = situacaoConf(c);
        return `<button class="linha-c" data-a="verCaixa" data-id="${c.id}">
          <span class="meio"><b>${dataHora(c.aberto_em)} até ${hora(c.fechado_em)}</b>
          <span>${esc(c.fechado_por || '')} · ${plural(c.resumo?.vendas ?? 0, 'venda', 'vendas')} · <span class="sit-conf ${sit.replace(/ /g, '-')}">${sit}</span></span></span>
          <span class="fim">${brl(c.resumo?.total || 0)}</span>${svg('chevron', 'p')}</button>`;
      }).join('')}</div>
    ${anteriores.length ? '' : vazio('conferir', 'Nenhum caixa fechado ainda', 'Os caixas fechados aparecem aqui para conferir, imprimir e enviar.')}`;
};
// lançar uma comanda sem sair da tela do caixa
A.novaComanda = () => { S.cat = ''; S.buscaProd = ''; abrirSheet(() => {
  if (document.body.classList.contains('pc')) return telaPdv();
  const c = S.carrinho;
  const q = {}; c.itens.forEach(i => (q[i.produto_id] = (q[i.produto_id] || 0) + i.qtd));
  const n = c.itens.reduce((s, i) => s + i.qtd, 0);
  return `${cab('Nova comanda', n ? `${plural(n, 'item', 'itens')} · ${brl(totalCarrinho(c))}` : 'Toque nos produtos')}
    ${seletorProdutos('carrinho')}
    <div class="rodape-sheet">
      <button class="btn sol gg bloco" data-a="revisar" ${n ? '' : 'disabled'}>${n ? `Continuar · ${brl(totalCarrinho(c))}` : 'Escolha os produtos'}${n ? svg('chevron', 'p') : ''}</button>
    </div>`;
}, { dinamica: true }); };
function telaPdv() {
  const c = S.carrinho, total = totalCarrinho(c), ok = c.itens.length > 0;
  const n = c.itens.reduce((s, i) => s + i.qtd, 0);
  return `<div class="pdv">
    <section class="pdv-prod" data-rolar="prod">${cab('Nova comanda', 'Clique nos produtos para pôr no pedido')}
      ${seletorProdutos('carrinho')}</section>
    <aside class="pdv-ped" data-rolar="ped" aria-label="Pedido">
      <div class="pdv-cab"><h3>Pedido</h3><span class="conta">${plural(n, 'item', 'itens')}</span></div>
      ${blocoDestino('carrinho')}
      <div class="bloco-sheet"><h4>Itens</h4>
        ${ok ? c.itens.map((it, ix) => itemEditavel(it, `data-alvo="carrinho" data-ix="${ix}"`)).join('') : vazio('cart', 'Nenhum item ainda', '<span>Os produtos que você clicar aparecem aqui</span>')}</div>
      <label class="campo"><span>Observação do pedido (opcional)</span>
        <input class="input" data-i="carObs" value="${esc(c.obs)}" placeholder="ex.: para viagem"></label>
      <div class="pdv-rodape">
        <div class="total-rodape"><span>Total<small data-tot-det>${c.tipo === 'delivery' ? `com entrega ${taxaCarrinho(c) ? brl(taxaCarrinho(c)) : 'grátis'}` : ''}</small></span><b data-tot-car>${brl(total)}</b></div>
        <button class="btn marca gg bloco" data-a="enviarPedido" ${ok ? '' : 'disabled'}>${svg('chef')}Enviar para a cozinha</button>
        ${tem('admin', 'caixa') ? `<button class="btn suave bloco" data-a="enviarPedido" data-receber="1" ${ok ? '' : 'disabled'}>Enviar e receber agora</button>` : ''}
      </div>
    </aside></div>`;
}
A.juntar = () => { S.juntar = true; S.sel.clear(); render(); };
A.sairJuntar = () => { S.juntar = false; S.sel.clear(); render(); };
A.marcar = d => {
  if (S.sel.has(d.id)) S.sel.delete(d.id); else S.sel.add(d.id);
  render();
};
A.limparSel = () => A.sairJuntar();
function barraSelecao(temNav) {
  if (!S.juntar) return '';
  const peds = [...S.sel].map(pedido).filter(emAberto);
  return `<div class="barra-acao ${temNav ? '' : 'sem-nav'}">
    <button class="limpar" data-a="sairJuntar" aria-label="Cancelar">${svg('x')}</button>
    <div class="resumo"><small>${peds.length ? plural(peds.length, 'comanda marcada', 'comandas marcadas') : 'Nenhuma marcada'}</small><b>${brl(peds.reduce((s, p) => s + +p.subtotal, 0))}</b></div>
    <button class="btn sol" data-a="cobrarSel" ${peds.length ? '' : 'disabled'}>${peds.length > 1 ? 'Receber juntas' : 'Receber'}</button></div>`;
}
A.cobrarSel = () => abrirPagamento([...S.sel]);
A.resumoCaixa = async () => {
  const cx = caixaAberto(); if (!cx) return;
  const r = resumoCaixa(await db.pedidosDoCaixa(cx.id), cx.troco_inicial);
  abrirSheet(() => `${cab('Pré-fechamento', `caixa aberto desde ${dataHora(cx.aberto_em)} · ${esc(cx.aberto_por || '')}`)}
    <p class="muted pequeno" style="margin-top:0">O que já foi recebido neste caixa até agora. O caixa continua aberto.</p>${tabelaResumo(r)}
    <div class="rodape-sheet"><div class="linha-btns"><button class="btn suave" data-a="editarCaixa" data-id="${cx.id}">${svg('pencil', 'p')}Editar troco</button>
      <button class="btn suave" data-a="relatorioCaixa" data-id="${cx.id}">${svg('printer', 'p')}Imprimir / enviar</button></div></div>`);
};

A.abrirCaixa = () => {
  if (caixaAberto()) { toast('Já existe um caixa aberto', true); return; }
  abrirSheet(() => `${cab('Abrir caixa', `${dataHora(agoraISO())} · ${esc(S.me.nome)}`)}
    <form data-f="abrirCaixa">
      <label class="campo"><span>Troco que já está na gaveta</span>
        <input class="input" name="troco" inputmode="decimal" placeholder="0,00" autofocus></label>
      <button class="btn verde gg bloco" type="submit">Abrir caixa</button></form>`);
};
F.abrirCaixa = async f => {
  await carregar('caixas');
  if (caixaAberto()) { fecharSheet(); toast('Outro aparelho já abriu o caixa', true); render(); return; }
  const troco = lerDinheiro(f.troco.value, 10000);
  if (troco === null) { toast('Troco inválido: digite só números, como 50,00', true); f.troco.focus(); return; }
  await db.insert('caixas', { aberto_em: agoraISO(), aberto_por: S.me.nome, troco_inicial: troco });
  await carregar('caixas'); fecharSheet(); render(); repintarDinamicas(); toast('Caixa aberto');
  await tirarPagasDaCozinha();
}
// comanda já paga de um caixa fechado não fica presa na fila da cozinha
// paga mas ainda na cozinha ou com delivery em aberto
const pendenteAposPago = p => p.pago && p.status !== 'cancelado' && (naCozinha(p) || (ehDelivery(p) && p.entrega !== 'concluida'));
const pagasNaCozinha = () => S.pedidos.filter(pendenteAposPago);
// soCaixaFechado: arrumação automática; não mexe no que foi pago antes de fazer num caixa ainda aberto
async function tirarPagasDaCozinha(soCaixaFechado = false) {
  for (const p of pagasNaCozinha().filter(p => !soCaixaFechado || !p.caixa_id || caixaDe(p.caixa_id)?.fechado_em)) {
    await mudarPedido(p.id, x => pendenteAposPago(x) ? entregarAoPagar(x) : null).catch(() => { });
  }
};
A.fecharCaixa = async () => {
  const cx = caixaAberto();
  const peds = await db.pedidosDoCaixa(cx.id);
  const r = resumoCaixa(peds, cx.troco_inicial);
  const abertas = S.pedidos.filter(emAberto).length, presas = pagasNaCozinha().length;
  S.fc = { cx, r }; S.cont = {};
  abrirSheet(() => `${cab('Fechar caixa', `Aberto em ${dataHora(cx.aberto_em)} por ${esc(cx.aberto_por || '')}`)}
    <h4 class="passo-fc"><i>1</i>O que o sistema registrou</h4>
    ${tabelaResumo(r)}
    ${abertas ? `<div class="obs" style="margin-top:12px">${svg('alert', 'p')}${plural(abertas, 'comanda continua aberta', 'comandas continuam abertas')} para o próximo caixa.</div>` : ''}
    ${presas ? `<div class="obs" style="margin-top:12px">${svg('alert', 'p')}${plural(presas, 'comanda paga ainda está', 'comandas pagas ainda estão')} na cozinha. Ao fechar, ${presas > 1 ? 'elas saem' : 'ela sai'} da fila.</div>` : ''}
    <form data-f="fecharCaixa" style="margin-top:16px">
      <h4 class="passo-fc"><i>2</i>Confira o que tem de verdade</h4>
      ${blocoConferencia(r)}
      <label class="campo"><span>Observação (opcional)</span><input class="input" name="obs"></label>
      <button class="btn marca gg bloco" type="submit">${svg('lock')}Fechar caixa</button></form>`);
};
// ---------- contagem fácil de dinheiro (notas e moedas) ----------
const NOTAS = [2, 5, 10, 20, 50, 100, 200], MOEDAS = [0.05, 0.1, 0.25, 0.5, 1];
const totalCont = () => r2(Object.entries(S.cont || {}).reduce((s, [v, q]) => s + +v * q, 0));
function contador(alvo, op = {}) {
  const item = v => {
    const q = S.cont?.[v] || '';
    return `<label class="cont-item"><span class="cont-v">${v < 1 ? 'R$ ' + fmtNum(v) : 'R$ ' + v}</span>
      <input class="input" inputmode="numeric" pattern="[0-9]*" data-i="cont" data-v="${v}" data-alvo="${alvo}" value="${q}" placeholder="0" aria-label="Quantidade de ${brl(v)}">
      <small id="cs-${alvo}-${String(v).replace('.', '_')}">${q ? brl(v * q) : ''}</small></label>`;
  };
  return `<div class="contador">
    <h4>Notas</h4><div class="cont-grade">${NOTAS.map(item).join('')}</div>
    <h4>Moedas</h4><div class="cont-grade">${MOEDAS.map(item).join('')}</div>
    ${op.semTotal ? '' : `<div class="cont-total"><span>Total contado</span><b id="ct-${alvo}">${brl(totalCont())}</b></div>`}</div>`;
}
I.cont = (d, el) => {
  const q = Math.max(0, parseInt(el.value.replace(/\D/g, '')) || 0);
  S.cont = S.cont || {};
  if (q) S.cont[d.v] = q; else delete S.cont[d.v];
  const sub = document.getElementById(`cs-${d.alvo}-${d.v.replace('.', '_')}`); if (sub) sub.textContent = q ? brl(+d.v * q) : '';
  const t = totalCont(), tot = document.getElementById('ct-' + d.alvo); if (tot) tot.textContent = brl(t);
  if (d.alvo === 'fc') { const inp = document.getElementById('cf-dinheiro'); if (inp) { inp.value = t ? fmtNum(t) : ''; I.conf(inp.dataset, inp); } }
};
A.contarDinheiro = () => {
  S.cont = {};
  abrirSheet(() => `${cab('Contar dinheiro', 'Quantas notas e moedas tem de cada')}${contador('livre', { semTotal: true })}
    <div class="rodape-sheet"><div class="cont-total fixo"><span>Total contado</span><b id="ct-livre">${brl(totalCont())}</b></div><div class="linha-btns">
      <button class="btn suave" data-a="limparCont">Limpar</button>
      <button class="btn marca" style="flex:2" data-a="fechar">Pronto</button></div></div>`);
};
A.recarregar = () => location.reload();
// foto que não carrega some, sem deixar ícone quebrado
document.addEventListener('error', e => { if (e.target?.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);
A.limparCont = () => { S.cont = {}; repintarTopo(); };
function tabelaResumo(r) {
  const extra = [`${plural(r.vendas, 'venda', 'vendas')}`, r.descontos ? `descontos − ${brl(r.descontos)}` : '', r.entregas ? `entregas ${brl(r.entregas)}` : ''].filter(Boolean).join(' · ');
  return `<div class="resumo-cx">
    <div class="rc-total"><span>Total recebido</span><b>${brl(r.total)}</b><small>${extra}</small></div>
    <div class="rc-formas">${Object.entries(FORMAS).map(([k, [ic, n]]) => `<div class="rc-forma ${(r.formas[k] || 0) ? '' : 'zero'}">${svg(ic, 'p')}<span>${n}${k === 'dinheiro' ? '<small>já sem troco</small>' : ''}</span><b>${brl(r.formas[k] || 0)}</b></div>`).join('')}</div>
    <div class="rc-gaveta"><span>${svg('wallet', 'p')}Dinheiro que deve ter na gaveta<small>troco inicial ${brl(r.troco_inicial)} + dinheiro ${brl(r.formas.dinheiro || 0)}</small></span><b>${brl(r.esperado_dinheiro)}</b></div>
  </div>`;
}
// ---------- conferência do caixa: na hora de fechar ou depois ----------
const CONF = [['dinheiro', 'Dinheiro na gaveta', 'já com o troco inicial'], ['pix', 'Pix', 'o que caiu na conta'],
  ['credito', 'Crédito', 'relatório da maquininha'], ['debito', 'Débito', 'relatório da maquininha']];
const esperadoConf = (r, k) => k === 'dinheiro' ? r.esperado_dinheiro : r2(r.formas?.[k] || 0);
function difConf(v, e) {
  if (v == null) return '';
  const d = r2(v - e);
  return d === 0 ? `<b class="ok">${svg('check', 'p')}Confere</b>` : d > 0 ? `<b class="sobra">Sobrando ${brl(d)}</b>` : `<b class="falta">Faltando ${brl(-d)}</b>`;
}
function blocoConferencia(r, val = {}) {
  return `<div class="conf"><h4>Conferência</h4>
    <p class="muted pequeno">Ponha quanto você conferiu de cada forma. O que ficar em branco dá para conferir depois.</p>
    <button type="button" class="btn suave gg bloco conf-todos" data-a="confirmarValores">${svg('check')}Confirmar valores do sistema<small>bateu tudo? um toque preenche o que está em branco</small></button>
    ${CONF.map(([k, n, dica]) => {
      const e = esperadoConf(r, k), v = val[k];
      return `<div class="conf-linha"><label for="cf-${k}" class="conf-n"><b>${n}</b><small>${dica} · sistema ${brl(e)}</small></label>
        <input class="input" id="cf-${k}" name="cf_${k}" inputmode="decimal" placeholder="${fmtNum(e)}" value="${v != null ? fmtNum(v) : ''}" data-i="conf" data-k="${k}" data-e="${e}">
        <span class="conf-dif" id="cfd-${k}">${difConf(v, e)}</span>
        ${k === 'dinheiro' ? `<details class="cont-box"><summary>${svg('calc', 'p')}Contar notas e moedas<small>põe quantas tem de cada uma</small></summary>${contador('fc')}</details>` : ''}</div>`;
    }).join('')}</div>`;
}
I.conf = (d, el) => {
  const box = document.getElementById('cfd-' + d.k); if (!box) return;
  box.innerHTML = el.value.trim() ? difConf(r2(num(el.value)), +d.e) : '';
};
A.confirmarValores = (d, el) => {
  const f = el.closest('form'); if (!f) return;
  let n = 0;
  CONF.forEach(([k]) => {
    const i = f['cf_' + k]; if (!i || i.value.trim()) return;
    i.value = fmtNum(+i.dataset.e); I.conf(i.dataset, i); n++;
  });
  toast(n ? 'Valores do sistema confirmados. Confira e toque em Salvar' : 'Todos os valores já estão preenchidos');
  f.querySelector('[type=submit]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
};
function lerConferencia(f, r) {
  const itens = {};
  CONF.forEach(([k]) => { const v = f['cf_' + k].value.trim(); if (v) itens[k] = { esperado: esperadoConf(r, k), conferido: r2(num(v)) }; });
  return Object.keys(itens).length ? { itens, feita_em: agoraISO(), feita_por: S.me.nome } : null;
}
F.fecharCaixa = async f => {
  const { cx } = S.fc;
  const peds = await db.pedidosDoCaixa(cx.id);
  const resumo = resumoCaixa(peds, cx.troco_inicial);
  const conf = lerConferencia(f, resumo);
  if (!confirm(conf ? 'Fechar o caixa agora?' : 'Fechar sem conferir? Depois dá para conferir na aba Conferência.')) return;
  await db.update('caixas', cx.id, {
    fechado_em: agoraISO(), fechado_por: S.me.nome, obs: f.obs.value.trim() || null,
    dinheiro_contado: conf?.itens.dinheiro ? conf.itens.dinheiro.conferido : null,
    resumo, conferencia: conf,
  });
  await tirarPagasDaCozinha();
  await carregar('caixas'); fecharSheet(); render(); toast('Caixa fechado');
  A.relatorioCaixa({ id: cx.id, fechou: '1' });
};
A.conferirCaixa = d => {
  const c = S.caixas.find(x => x.id === d.id); if (!c || travado(c.id)) return;
  const r = S.vc?.id === c.id ? resumoCaixa(S.vc.peds, c.troco_inicial) : c.resumo; if (!r) return;
  S.fc = { cx: c, r }; S.cont = {};
  const val = Object.fromEntries(Object.entries(c.conferencia?.itens || {}).map(([k, x]) => [k, x.conferido]));
  if (val.dinheiro == null && c.dinheiro_contado != null) val.dinheiro = c.dinheiro_contado;
  abrirSheet(() => `${cab('Conferir caixa', `${dataHora(c.aberto_em)} até ${dataHora(c.fechado_em)}`)}
    ${tabelaResumo(r)}
    <form data-f="conferirCaixa" style="margin-top:16px">${blocoConferencia(r, val)}
      <button class="btn marca gg bloco" type="submit">${svg('check')}Salvar conferência</button></form>`);
};
F.conferirCaixa = async f => {
  const { cx, r } = S.fc;
  const conf = lerConferencia(f, r);
  if (!conf) { toast('Ponha pelo menos um valor conferido', true); return; }
  await db.update('caixas', cx.id, { conferencia: conf, dinheiro_contado: conf.itens.dinheiro ? conf.itens.dinheiro.conferido : cx.dinheiro_contado ?? null });
  await carregar('caixas'); await refazerResumo(cx.id); await fecharTodas(); render(); toast('Conferência salva');
};
function tabelaConferencia(c) {
  const it = c.conferencia?.itens || (c.dinheiro_contado != null ? { dinheiro: { esperado: c.resumo?.esperado_dinheiro || 0, conferido: c.dinheiro_contado } } : null);
  if (!it) return '';
  return `<div class="cartao"><table class="tabela conf-tab">
    <tr><th>Conferência</th><th class="n">Sistema</th><th class="n">Conferido</th></tr>
    ${CONF.map(([k, n]) => it[k] ? `<tr><td>${n}<br>${difConf(it[k].conferido, it[k].esperado)}</td><td class="n">${brl(it[k].esperado)}</td><td class="n forte">${brl(it[k].conferido)}</td></tr>` : '').join('')}
  </table>${c.conferencia ? `<p class="muted pequeno" style="margin:8px 2px 0">Conferido por ${esc(c.conferencia.feita_por || '')} em ${dataHora(c.conferencia.feita_em)}</p>` : ''}</div>`;
}
const situacaoConf = c => {
  const it = c.conferencia?.itens;
  if (!it && c.dinheiro_contado == null) return c.gravado_em ? 'gravado' : 'falta conferir';
  const difs = it ? Object.values(it).map(x => r2(x.conferido - x.esperado)) : [r2(c.dinheiro_contado - (c.resumo?.esperado_dinheiro || 0))];
  return difs.every(x => x === 0) ? 'conferido' : 'com diferença';
};
// ---------- caixa fechado: ver, editar, gravar e excluir ----------
// caixa gravado fica travado: ninguém muda vendas nem conferência até o Administrador desgravar
const gravado = c => !!c?.gravado_em;
const caixaDe = id => S.caixas.find(c => c.id === id);
function travado(caixaId) {
  const c = caixaDe(caixaId);
  if (gravado(c)) { toast('Esse caixa está gravado. Desgrave para mudar.', true); return true; }
  return false;
}
// refaz o resumo de um caixa já fechado depois de uma edição (a conferência guarda o que foi contado)
async function refazerResumo(caixaId) {
  const c = caixaDe(caixaId); if (!c || !c.fechado_em) return;
  const resumo = resumoCaixa(await db.pedidosDoCaixa(c.id), c.troco_inicial);
  const it = c.conferencia?.itens;
  const conferencia = it ? { ...c.conferencia, itens: Object.fromEntries(Object.entries(it).map(([k, x]) => [k, { ...x, esperado: esperadoConf(resumo, k) }])) } : c.conferencia || null;
  await db.update('caixas', c.id, { resumo, conferencia });
  await carregar('caixas');
}
// vendas agrupadas: comandas recebidas juntas viram uma venda só
function vendasDe(peds) {
  const g = new Map();
  peds.filter(p => p.pago).forEach(p => { const k = p.pagamento_grupo || p.id; g.set(k, [...(g.get(k) || []), p]); });
  return [...g.values()].sort((a, b) => (b[0].pago_em || '').localeCompare(a[0].pago_em || ''));
}
const formasTxt = ps => [...new Set(ps.flatMap(p => (p.pagamentos || []).map(x => FORMAS[x.forma]?.[1] || x.forma)))].join(' + ') || 'sem pagamento';
async function atualizarVc() { if (S.vc) S.vc.peds = await db.pedidosDoCaixa(S.vc.id); }
// ---------- busca de caixa por data ----------
C.cxDia = async (d, el) => {
  const dia = el.value;
  if (!dia) return A.cxLimpar();
  S.cxBusca = { dia, carregando: true, lista: [] }; render();
  const ini = new Date(dia + 'T00:00'), fim = maisDias(ini, 1);
  try { S.cxBusca = { dia, lista: await db.caixasPeriodo(ini.toISOString(), fim.toISOString()) }; }
  catch (e) { S.cxBusca = null; toast(e.message, true); }
  // os achados entram na lista conhecida (para abrir o resumo)
  (S.cxBusca?.lista || []).forEach(c => { if (!S.caixas.some(x => x.id === c.id)) S.caixas.push(c); });
  render();
};
A.cxLimpar = () => { S.cxBusca = null; render(); };
// ---------- relatório do caixa: imprimir, WhatsApp, copiar, baixar ----------
function dadosRelCaixa(c, peds) {
  const r = resumoCaixa(peds, c.troco_inicial), vendas = vendasDe(peds);
  const prod = {};
  peds.forEach(p => (p.itens || []).forEach(i => { const m = (prod[i.nome] = prod[i.nome] || { q: 0, v: 0 }); m.q += i.qtd; m.v += i.preco * i.qtd; }));
  const top = Object.entries(prod).sort((a, b) => b[1].q - a[1].q);
  return { r, vendas, top, conf: c.conferencia?.itens || null };
}
function textoRelCaixa(c, peds) {
  const { r, vendas, top, conf } = dadosRelCaixa(c, peds);
  const l = ['*DEUS PROVERÁ · RELATÓRIO DO CAIXA*', `${dataHora(c.aberto_em)} até ${c.fechado_em ? dataHora(c.fechado_em) : 'agora'}`,
    `Aberto por ${c.aberto_por || '-'}${c.fechado_por ? ' · fechado por ' + c.fechado_por : ''}`, '',
    `*Total recebido: ${brl(r.total)}*`, `Vendas: ${r.vendas}`];
  Object.entries(FORMAS).forEach(([f, [, n]]) => l.push(`${n}${f === 'dinheiro' ? ' (já sem troco)' : ''}: ${brl(r.formas[f] || 0)}`));
  if (r.descontos) l.push(`Descontos dados: ${brl(r.descontos)}`);
  if (r.entregas) l.push(`Taxas de entrega (já no total): ${brl(r.entregas)}`);
  l.push('', `Troco inicial: ${brl(r.troco_inicial)}`, `*Dinheiro que deve ter na gaveta: ${brl(r.esperado_dinheiro)}*`);
  if (conf) {
    l.push('', '*Conferência*');
    Object.entries(conf).forEach(([k, x]) => { const dif = r2(x.conferido - x.sistema); l.push(`${k === 'dinheiro' ? 'Dinheiro na gaveta' : FORMAS[k]?.[1] || k}: contado ${brl(x.conferido)} · sistema ${brl(x.sistema)}${dif ? ` · ${dif > 0 ? 'sobra' : 'falta'} ${brl(Math.abs(dif))}` : ' · certo'}`); });
  }
  if (c.obs) l.push('', `Obs.: ${c.obs}`);
  if (vendas.length) { l.push('', '*Vendas*'); vendas.forEach(g => l.push(`${hora(g[0].pago_em)} · ${g.map(p => '#' + p.numero + ' ' + tituloTxt(p)).join(' + ')} · ${formasTxt(g)} · ${brl(g.reduce((s2, p) => s2 + +p.total, 0))}`)); }
  if (top.length) { l.push('', '*Produtos vendidos*'); top.forEach(([n, m]) => l.push(`${m.q}x ${n} · ${brl(m.v)}`)); }
  return l.join('\n');
}
function csvRelCaixa(c, peds) {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, n = v => fmtNum(+v || 0);
  const linhas = [['Data', 'Hora', 'Comanda', 'Cliente / mesa', 'Tipo', 'Itens', 'Dinheiro', 'Pix', 'Crédito', 'Débito', 'Troco', 'Desconto', 'Taxa de entrega', 'Total'].map(q).join(';')];
  [...peds].sort((a, b) => (a.pago_em || '').localeCompare(b.pago_em || '')).forEach(p => {
    const f = { dinheiro: 0, pix: 0, credito: 0, debito: 0 }; (p.pagamentos || []).forEach(x => (f[x.forma] = (f[x.forma] || 0) + +x.valor));
    const dt = new Date(p.pago_em);
    linhas.push([dt.toLocaleDateString('pt-BR'), hora(p.pago_em), p.numero, tituloTxt(p), ehDelivery(p) ? 'Delivery' : 'Mesa/balcão',
      (p.itens || []).map(i => `${i.qtd}x ${i.nome}`).join(', '), n(f.dinheiro), n(f.pix), n(f.credito), n(f.debito), n(p.troco), n(p.desconto), n(taxaDe(p)), n(p.total)].map(q).join(';'));
  });
  return '\ufeff' + linhas.join('\r\n');
}
function htmlRelCaixa(c, peds) {
  const { r, vendas, top, conf } = dadosRelCaixa(c, peds);
  const ln = (a, b, forte) => `<div class="l${forte ? ' f' : ''}"><span>${a}</span><span>${b}</span></div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
  <title>Caixa ${dataHora(c.aberto_em).replace(/\D/g, '-')}</title><style>
  @page { size: 72mm auto; margin: 2mm; } body { font: 13px/1.35 ui-monospace, monospace; width: 68mm; margin: 0 auto; color: #000; }
  h1 { font-size: 17px; margin: 0; text-align: center; } h2 { font-size: 14px; margin: 8px 0 2px; } .c { text-align: center; }
  hr { border: 0; border-top: 1px dashed #000; margin: 6px 0; } .l { display: flex; justify-content: space-between; gap: 6px; } .f { font-weight: bold; font-size: 15px; }
  .v { margin: 3px 0; } .v small { display: block; }
  </style></head><body>
  <h1>DEUS PROVERÁ</h1><div class="c"><b>Relatório do caixa</b><br>${dataHora(c.aberto_em)} até ${c.fechado_em ? dataHora(c.fechado_em) : 'agora'}<br>Aberto por ${esc(c.aberto_por || '-')}${c.fechado_por ? ' · fechado por ' + esc(c.fechado_por) : ''}</div><hr>
  ${ln('Total recebido', brl(r.total), 1)}${ln('Vendas', r.vendas)}
  ${Object.entries(FORMAS).map(([f, [, n]]) => ln(n, brl(r.formas[f] || 0))).join('')}
  ${r.descontos ? ln('Descontos', brl(r.descontos)) : ''}${r.entregas ? ln('Taxas de entrega', brl(r.entregas)) : ''}<hr>
  ${ln('Troco inicial', brl(r.troco_inicial))}${ln('Deve ter na gaveta', brl(r.esperado_dinheiro), 1)}
  ${conf ? `<hr><h2>Conferência</h2>${Object.entries(conf).map(([k, x]) => { const dif = r2(x.conferido - x.sistema); return ln(k === 'dinheiro' ? 'Gaveta' : FORMAS[k]?.[1] || k, `${brl(x.conferido)}${dif ? (dif > 0 ? ' +' : ' -') + brl(Math.abs(dif)) : ' ok'}`); }).join('')}` : ''}
  ${c.obs ? `<hr><div>Obs.: ${esc(c.obs)}</div>` : ''}
  ${vendas.length ? `<hr><h2>Vendas</h2>${vendas.map(g => `<div class="v">${ln(`${hora(g[0].pago_em)} ${g.map(p => '#' + p.numero).join('+')}`, brl(g.reduce((s2, p) => s2 + +p.total, 0)))}<small>${esc(g.map(tituloTxt).join(' + '))} · ${esc(formasTxt(g))}</small></div>`).join('')}` : ''}
  ${top.length ? `<hr><h2>Produtos</h2>${top.map(([n, m]) => ln(`${m.q}x ${esc(n)}`, brl(m.v))).join('')}` : ''}<hr>
  </body></html>`;
}
A.relatorioCaixa = async d => {
  const c = caixaDe(d.id); if (!c) return;
  const peds = S.vc?.id === c.id && S.vc.peds ? S.vc.peds : await db.pedidosDoCaixa(c.id);
  S.relCx = { id: c.id, peds };
  abrirSheet(() => {
    const t = textoRelCaixa(c, peds);
    return `${cab(d.fechou ? 'Caixa fechado' : 'Relatório do caixa', `${dataHora(c.aberto_em)} até ${c.fechado_em ? dataHora(c.fechado_em) : 'agora'}`)}
      ${d.fechou ? `<p class="pergunta-rel">Quer imprimir o relatório do caixa ou enviar pelo WhatsApp?</p>` : ''}
      <pre class="cartao rel-txt">${esc(t.replace(/\*/g, ''))}</pre>
      <div class="rodape-sheet"><div class="linha-btns">
        <button class="btn suave" data-a="imprimirRelCaixa">${svg('printer', 'p')}Imprimir</button>
        <a class="btn verde" href="https://wa.me/?text=${encodeURIComponent(t)}" target="_blank" rel="noopener">${svg('message', 'p')}WhatsApp</a></div>
        <div class="linha-btns">
        <button class="btn suave" data-a="baixarRelCaixa">${svg('download', 'p')}Baixar planilha</button>
        <button class="btn suave" data-a="copiarRelCaixa">${svg('copy', 'p')}Copiar</button></div>
        ${d.fechou ? `<button class="btn fantasma bloco" data-a="fechar">Agora não</button>` : ''}</div>`;
  });
};
const relCx = () => { const c = caixaDe(S.relCx?.id); return c ? [c, S.relCx.peds] : null; };
A.imprimirRelCaixa = () => {
  const x = relCx(); if (!x) return; const html = htmlRelCaixa(...x);
  const w = window.open('', '_blank');
  if (w) { w.document.write(html); w.document.close(); w.focus(); setTimeout(() => w.print(), 300); }
  else baixarArquivo(html.replace('</body>', '<script>onload = () => print()<\/script></body>'), `caixa-${diaArquivo(x[0])}.html`, 'text/html');
};
A.baixarRelCaixa = () => { const x = relCx(); if (!x) return; baixarArquivo(csvRelCaixa(...x), `caixa-${diaArquivo(x[0])}.csv`, 'text/csv;charset=utf-8'); toast('Planilha do caixa baixada'); };
A.copiarRelCaixa = async () => {
  const x = relCx(); if (!x) return;
  try { await navigator.clipboard.writeText(textoRelCaixa(...x).replace(/\*/g, '')); toast('Relatório copiado'); }
  catch { toast('Não foi possível copiar', true); }
};
const diaArquivo = c => { const d = new Date(c.aberto_em); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function baixarArquivo(conteudo, nome, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo })); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
A.verCaixa = async d => {
  S.vc = { id: d.id, peds: await db.pedidosDoCaixa(d.id) };
  abrirSheet(sheetVerCaixa, { dinamica: true });
};
function sheetVerCaixa() {
  const c = caixaDe(S.vc.id);
  if (!c) return `${cab('Caixa')}${vazio('trash', 'Caixa excluído', '')}`;
  const pode = tem('admin', 'caixa'), trav = gravado(c), vendas = vendasDe(S.vc.peds);
  const r = resumoCaixa(S.vc.peds, c.troco_inicial); // sempre das vendas de verdade, já com as edições
  return `${cab('Resumo do caixa', `${dataHora(c.aberto_em)} até ${c.fechado_em ? dataHora(c.fechado_em) : 'agora'}`)}
    <p class="muted pequeno" style="margin-top:0">Aberto por ${esc(c.aberto_por || '')} · fechado por ${esc(c.fechado_por || '')}</p>
    ${trav ? `<div class="selo-gravado">${svg('lock', 'p')}<span><b>Caixa gravado</b>por ${esc(c.gravado_por || '')} em ${dataHora(c.gravado_em)}. Nada mais muda.</span></div>` : ''}
    ${tabelaResumo(r)}
    ${tabelaConferencia(c)}
    ${c.obs ? `<div class="obs" style="margin-top:12px">${svg('note', 'p')}${esc(c.obs)}</div>` : ''}
    <h4 class="subtitulo" style="margin:18px 2px 8px">Vendas deste caixa <span class="conta">${vendas.length}</span></h4>
    ${vendas.length ? `<div class="lista-c">${vendas.map(g => `<div class="linha-c venda">
      <span class="abrir"><span class="meio"><b>${g.map(titulo).join(' + ')}</b><span>${g.map(p => '#' + p.numero).join(', ')} · ${hora(g[0].pago_em)} · ${formasTxt(g)}${+g.reduce((s2, p) => s2 + +(p.troco || 0), 0) ? ' · troco ' + brl(g.reduce((s2, p) => s2 + +(p.troco || 0), 0)) : ''}</span></span>
      <span class="fim">${brl(g.reduce((s2, p) => s2 + +p.total, 0))}</span></span>
      ${pode && !trav ? `<button class="btn peq suave" data-a="editarVenda" data-id="${g[0].id}" data-cx="${c.id}">${svg('pencil', 'p')}Editar</button>` : ''}</div>`).join('')}</div>`
      : `<p class="muted pequeno">Nenhuma venda neste caixa.</p>`}
    ${pode ? `<div class="rodape-sheet acoes-caixa">
      <button class="btn suave gg bloco" data-a="relatorioCaixa" data-id="${c.id}">${svg('printer', 'p')}Imprimir, enviar ou baixar o relatório</button>
      ${trav ? (tem('admin') ? `<button class="btn suave gg bloco" data-a="desgravarCaixa" data-id="${c.id}">${svg('unlock', 'p')}Desgravar caixa</button>` : `<p class="muted pequeno">Só o Administrador pode desgravar.</p>`)
      : `<button class="btn ${c.conferencia ? 'suave' : 'marca'} gg bloco" data-a="conferirCaixa" data-id="${c.id}">${svg('check')}${c.conferencia ? 'Refazer conferência' : 'Conferir agora'}</button>
        <div class="linha-btns">
          <button class="btn suave" data-a="editarCaixa" data-id="${c.id}">${svg('pencil', 'p')}Editar caixa</button>
          <button class="btn verde" data-a="gravarCaixa" data-id="${c.id}">${svg('lock', 'p')}Gravar caixa</button></div>
        <div class="linha-btns">
          <button class="btn suave" data-a="reabrirCaixa" data-id="${c.id}">${svg('undo', 'p')}Reabrir caixa</button>
          ${tem('admin') ? `<button class="btn perigo" data-a="excluirCaixa" data-id="${c.id}">${svg('trash', 'p')}Excluir caixa</button>` : ''}</div>`}
    </div>` : ''}`;
}
// troco inicial e observação
A.editarCaixa = d => {
  const c = caixaDe(d.id); if (!c || travado(c.id)) return;
  abrirSheet(() => `${cab('Editar caixa', `${dataHora(c.aberto_em)}${c.fechado_em ? ' até ' + dataHora(c.fechado_em) : ''}`)}
    <form data-f="editarCaixa" data-id="${c.id}">
      <label class="campo"><span>Troco que tinha na gaveta ao abrir</span>
        <input class="input" name="troco" inputmode="decimal" value="${fmtNum(+c.troco_inicial || 0)}"></label>
      <label class="campo"><span>Observação</span><input class="input" name="obs" value="${esc(c.obs || '')}"></label>
      <button class="btn marca gg bloco" type="submit">${svg('check')}Salvar</button></form>`);
};
F.editarCaixa = async f => {
  const id = f.dataset.id; if (travado(id)) return;
  const troco = lerDinheiro(f.troco.value, 10000);
  if (troco === null) { toast('Troco inválido: digite só números, como 50,00', true); f.troco.focus(); return; }
  await db.update('caixas', id, { troco_inicial: troco, obs: f.obs.value.trim() || null });
  await carregar('caixas'); await refazerResumo(id);
  fecharSheet(); render(); repintarDinamicas(); toast('Caixa salvo');
};
A.gravarCaixa = async d => {
  const c = caixaDe(d.id); if (!c) return;
  if (!c.conferencia && !confirm('Esse caixa ainda não foi conferido. Gravar assim mesmo?')) return;
  if (!confirm('Gravar o caixa? Depois de gravado, ninguém muda as vendas nem a conferência. Só o Administrador pode desgravar.')) return;
  await db.update('caixas', c.id, { gravado_em: agoraISO(), gravado_por: S.me.nome });
  await carregar('caixas'); render(); repintarDinamicas(); toast('Caixa gravado');
};
A.desgravarCaixa = async d => {
  if (!tem('admin')) return;
  if (!confirm('Desgravar o caixa? Ele volta a poder ser editado.')) return;
  await db.update('caixas', d.id, { gravado_em: null, gravado_por: null });
  await carregar('caixas'); render(); repintarDinamicas(); toast('Caixa desgravado');
};
A.reabrirCaixa = async d => {
  const c = caixaDe(d.id); if (!c || travado(c.id)) return;
  await carregar('caixas');
  if (caixaAberto()) { toast('Já tem um caixa aberto. Feche ele antes de reabrir outro.', true); return; }
  if (!confirm('Reabrir esse caixa? Ele volta a receber vendas e a conferência feita é apagada (confira de novo ao fechar).')) return;
  await db.update('caixas', c.id, { fechado_em: null, fechado_por: null, resumo: null, conferencia: null, dinheiro_contado: null });
  S.vc = null; await carregar(); await fecharTodas(); render(); toast('Caixa aberto de novo');
};
A.excluirCaixa = async d => {
  const c = caixaDe(d.id); if (!c || !tem('admin') || travado(c.id)) return;
  const peds = await db.pedidosDoCaixa(c.id), n = vendasDe(peds).length;
  if (!confirm(`Excluir o caixa de ${dataHora(c.aberto_em)}${n ? ` e ${plural(n, 'a venda', 'as ' + n + ' vendas')} dele` : ''}? Apaga de vez, não tem volta.`)) return;
  for (const p of peds) await db.remove('pedidos', p.id);
  await db.remove('caixas', c.id);
  S.vc = null; await carregar(); await fecharTodas(); render(); toast('Caixa excluído');
};

// ---------- editar uma venda já recebida: formas de pagamento e desconto ----------
A.editarVenda = async d => {
  const todos = [...(S.vc?.peds || []), ...S.pedidosCaixa, ...S.pedidos];
  const p = todos.find(x => x.id === d.id); if (!p) return;
  if (p.caixa_id && travado(p.caixa_id)) return;
  const grupo = [...new Map(todos.filter(x => p.pagamento_grupo ? x.pagamento_grupo === p.pagamento_grupo : x.id === p.id).map(x => [x.id, x])).values()];
  const vals = { dinheiro: 0, pix: 0, credito: 0, debito: 0 };
  grupo.forEach(x => (x.pagamentos || []).forEach(y => (vals[y.forma] = r2((vals[y.forma] || 0) + +y.valor))));
  S.ev = { ids: grupo.map(x => x.id), caixa: p.caixa_id, peds: grupo,
    sub: r2(grupo.reduce((s2, x) => s2 + +x.subtotal, 0)), desc: r2(grupo.reduce((s2, x) => s2 + +(x.desconto || 0), 0)), vals };
  abrirSheet(sheetEditarVenda);
};
function calcEv() {
  const e = S.ev, desc = r2(Math.min(Math.max(e.desc, 0), e.sub)), total = r2(e.sub - desc);
  const pago = r2(Object.values(e.vals).reduce((a, b) => a + b, 0));
  const troco = r2(Math.max(pago - total, 0)), falta = r2(Math.max(total - pago, 0));
  const erro = falta > 0 ? `Falta ${brl(falta)}` : troco > e.vals.dinheiro + 0.001 ? 'Troco só sai do dinheiro: baixe o Pix ou o cartão' : '';
  return { desc, total, pago, troco, falta, erro };
}
const statusEv = c => c.erro ? `<b class="falta">${c.erro}</b>` : `<b class="ok">${svg('check', 'p')}Fecha certinho${c.troco ? ` · troco ${brl(c.troco)}` : ''}</b>`;
function sheetEditarVenda() {
  const e = S.ev, c = calcEv();
  return `${cab('Editar venda', e.peds.map(tituloTxt).map(esc).join(' + '))}
    <div class="cartao"><table class="tabela">
      <tr><td>Valor das comandas</td><td class="n">${brl(e.sub)}</td></tr>
      <tr><td class="forte">Total a receber</td><td class="n forte" id="ev-total">${brl(c.total)}</td></tr></table></div>
    <p class="muted pequeno" style="margin:14px 2px 6px">Toque para pôr tudo numa forma só:</p>
    <div class="ev-rapido">${Object.entries(FORMAS).map(([k, [ic, n]]) => `<button class="btn peq suave" data-a="evTudo" data-k="${k}">${svg(ic, 'p')}Tudo no ${n}</button>`).join('')}</div>
    <div class="conf" style="margin-top:12px">
      ${Object.entries(FORMAS).map(([k, [, n]]) => `<div class="conf-linha"><label for="ev-${k}" class="conf-n"><b>${n}</b>${k === 'dinheiro' ? '<small>o que a pessoa entregou</small>' : ''}</label>
        <input class="input" id="ev-${k}" inputmode="decimal" placeholder="0,00" value="${e.vals[k] ? fmtNum(e.vals[k]) : ''}" data-i="ev" data-k="${k}"></div>`).join('')}
      <div class="conf-linha"><label for="ev-desc" class="conf-n"><b>Desconto</b><small>em reais</small></label>
        <input class="input" id="ev-desc" inputmode="decimal" placeholder="0,00" value="${e.desc ? fmtNum(e.desc) : ''}" data-i="ev" data-k="desc"></div>
    </div>
    <p class="ev-status" id="ev-status">${statusEv(c)}</p>
    <div class="rodape-sheet">
      <button class="btn marca gg bloco" data-a="evSalvar">${svg('check')}Salvar venda</button>
      <button class="btn perigo bloco" data-a="cancelarBaixa" data-id="${e.ids[0]}">${svg('undo', 'p')}Desfazer venda</button>
      <p class="muted pequeno" style="margin:0;text-align:center">Desfazer devolve a comanda para as abertas.</p></div>`;
}
I.ev = (d, el) => {
  const v = r2(num(el.value));
  if (d.k === 'desc') S.ev.desc = v; else S.ev.vals[d.k] = v;
  const c = calcEv();
  document.getElementById('ev-total').textContent = brl(c.total);
  document.getElementById('ev-status').innerHTML = statusEv(c);
};
A.evTudo = d => {
  const c = calcEv();
  Object.keys(S.ev.vals).forEach(k => (S.ev.vals[k] = k === d.k ? c.total : 0));
  repintarTopo();
};
A.evSalvar = async (d, el) => {
  const e = S.ev, c = calcEv();
  if (c.erro) { toast(c.erro, true); return; }
  if (e.caixa && travado(e.caixa)) return;
  el.disabled = true;
  const peds = e.peds;
  const descs = repartir(c.desc, peds.map(p => +p.subtotal));
  const totais = peds.map((p, i) => r2(+p.subtotal - descs[i]));
  const pesos = c.total > 0 ? totais : peds.map(p => +p.subtotal);
  const pags = Object.entries(e.vals).filter(([, v]) => v > 0).map(([forma, valor]) => ({ forma, valor }));
  const porForma = pags.map(x => repartir(x.valor, pesos));
  const trocos = repartir(c.troco, pesos);
  try {
    for (let i = 0; i < peds.length; i++) {
      await salvarPedido(peds[i].id, { desconto: descs[i], total: totais[i], troco: trocos[i],
        pagamentos: pags.map((x, j) => ({ forma: x.forma, valor: porForma[j][i] })).filter(x => x.valor > 0) });
    }
    if (e.caixa) await refazerResumo(e.caixa);
    await carregar('pedidos'); await atualizarVc();
  } finally { el.disabled = false; }
  fecharSheet(); render(); repintarDinamicas(); toast('Venda corrigida');
};

// ---------- receber (uma ou várias comandas) ----------
A.cobrar = d => abrirPagamento([d.id], { manterCozinha: !!d.cozinha });
// manterCozinha: "Enviar e receber agora": pagou antes, a cozinha ainda vai fazer (sai quando a cozinha entregar)
function abrirPagamento(ids, op = {}) {
  const peds = ids.map(pedido).filter(emAberto);
  if (!peds.length) { toast('Essa comanda não está mais aberta', true); return; }
  S.pag = { ids: peds.map(p => p.id), tipo: 'R$', desc: '', pags: [], foco: null, manterCozinha: !!op.manterCozinha };
  abrirSheet(sheetPagamento, {
    dinamica: true,
    depois: sh => { const i = sh.querySelector('[data-foco]'); if (i) { i.focus(); i.select(); S.pag.foco = null; } },
  });
}
function calcPag() {
  const peds = S.pag.ids.map(pedido).filter(Boolean);
  const sub = r2(peds.reduce((s, p) => s + +p.subtotal, 0));
  const taxa = r2(peds.reduce((s, p) => s + taxaDe(p), 0));
  let d = S.pag.tipo === '%' ? sub * num(S.pag.desc) / 100 : num(S.pag.desc);
  d = r2(Math.min(Math.max(d, 0), sub));
  const total = r2(sub - d);
  const pago = r2(S.pag.pags.reduce((s, x) => s + num(x.valor), 0));
  const din = r2(S.pag.pags.filter(x => x.forma === 'dinheiro').reduce((s, x) => s + num(x.valor), 0));
  const exc = r2(pago - total);
  let estado, msg;
  if (!S.pag.pags.length) { estado = 'falta'; msg = 'Escolha como vai pagar'; }
  else if (exc < 0) { estado = 'falta'; msg = `Falta ${brl(-exc)}`; }
  else if (exc > din + 0.001) { estado = 'erro'; msg = 'Passou do total. Só dinheiro pode ter troco.'; }
  else if (exc > 0) { estado = 'troco'; msg = `Troco ${brl(exc)}`; }
  else { estado = 'ok'; msg = 'Valor certo'; }
  return { peds, sub, taxa, d, total, pago, troco: exc > 0 ? exc : 0, estado, msg, pode: ['ok', 'troco'].includes(estado) };
}
function sheetPagamento() {
  const c = calcPag(), cx = caixaAberto(), varias = c.peds.length > 1;
  const titulos = c.peds.map(p => titulo(p) + (p.mesa && p.cliente_nome ? ` (${esc(p.cliente_nome)})` : '')).join(', ');
  const detalhe = [c.taxa || c.peds.some(ehDelivery) ? `itens ${brl(c.sub - c.taxa)} + entrega ${c.taxa ? brl(c.taxa) : 'grátis'}` : '', c.d ? `desconto − ${brl(c.d)}` : ''].filter(Boolean).join(' · ');
  return `${cab(varias ? `Receber ${c.peds.length} comandas` : 'Receber', titulos)}
    ${!cx ? `<div class="painel-caixa fechado" style="margin-bottom:16px"><span class="ponto"></span><div class="txt"><b>Caixa fechado</b><span>Abra para poder receber</span></div>
      <button class="btn verde peq" data-a="abrirCaixa">Abrir</button></div>` : ''}
    ${varias ? `<div class="junta">${c.peds.map(p => `<div class="total-linha"><span>${titulo(p)} <span class="muted">#${p.numero}</span></span><span>${brl(p.subtotal)}</span></div>`).join('')}</div>` : ''}
    <div class="pag-total"><span>Total a receber</span><b id="pag-total">${brl(c.total)}</b><small id="pag-det">${detalhe}</small></div>
    <div class="bloco-sheet" style="margin-top:14px"><h4>Como vai pagar?</h4>
      <p class="muted pequeno dica-pag">${S.pag.pags.length ? 'Dividiu? Toque de novo na forma para pôr outra parte (ex.: 2 Pix).' : 'Um toque já põe o valor todo.'}</p>
      <div class="formas">${Object.entries(FORMAS).map(([k, [ic, n]]) => { const q = S.pag.pags.filter(x => x.forma === k).length;
        return `<button class="forma ${q ? 'sel' : ''}" data-a="pagAdd" data-f="${k}">${svg(ic)}${n}${q > 1 ? `<span class="qf">${q}×</span>` : ''}</button>`; }).join('')}</div></div>
    <div id="pag-lista">${S.pag.pags.map((x, i) => linhaPag(x, i, c)).join('')}</div>
    <div id="pag-resumo" class="resumo-pag ${c.estado}">${resumoPagHtml(c)}</div>
    <details class="pag-desc" ${S.pag.desc ? 'open' : ''}><summary>${svg('minus', 'p')}Dar desconto${c.d ? ` <b>− ${brl(c.d)}</b>` : ''}</summary>
      <div class="total-linha"><span>Desconto</span>
      <span style="display:flex;gap:6px;align-items:center">
        <span class="seg"><button class="${S.pag.tipo === 'R$' ? 'sel' : ''}" data-a="pagTipo" data-t="R$">R$</button><button class="${S.pag.tipo === '%' ? 'sel' : ''}" data-a="pagTipo" data-t="%">%</button></span>
        <input class="input" style="width:96px;min-height:46px;text-align:right" inputmode="decimal" placeholder="0" value="${esc(S.pag.desc)}" data-i="pagDesc"></span></div></details>
    <div class="rodape-sheet"><button class="btn verde gg bloco" id="pag-ok" data-a="pagConfirmar" ${c.pode && cx ? '' : 'disabled'}>${svg('check')}Confirmar recebimento</button></div>`;
}
// troco em notas: a combinação com menos notas e mais 1 ou 2 jeitos com notas menores
const CEDULAS = [200, 100, 50, 20, 10, 5, 2], MOEDAS_T = [1, 0.5, 0.25, 0.1, 0.05];
function quebrar(valor, lista) {
  let resto = Math.round(valor * 100); const r = [];
  for (const v of lista) { const c = Math.round(v * 100), q = Math.floor(resto / c); if (q) { r.push([v, q]); resto -= q * c; } }
  return resto ? null : r;
}
const txtNotas = r => r.map(([v, q]) => `${q} ${v >= 2 ? (q > 1 ? 'notas' : 'nota') : (q > 1 ? 'moedas' : 'moeda')} de ${brl(v)}`).join(' + ');
function trocoEmNotas(troco) {
  if (!(troco > 0)) return [];
  const todas = [...CEDULAS, ...MOEDAS_T], jeitos = [];
  const add = r => { if (r && !jeitos.some(j => JSON.stringify(j) === JSON.stringify(r)) && r.reduce((s, [, q]) => s + q, 0) <= 12) jeitos.push(r); };
  add(quebrar(troco, todas));
  // sem a nota maior da primeira opção (ex.: 30 = 20 + 10, ou 3 de 10, ou 6 de 5)
  for (const so of [10, 5, 2]) if (so < troco) add(quebrar(troco, [so, ...MOEDAS_T]));
  return jeitos.slice(0, 3);
}
function resumoPagHtml(c) {
  if (c.estado !== 'troco') return c.msg;
  const j = trocoEmNotas(c.troco);
  return `${c.msg}${j.length ? `<span class="notas-troco"><span>Dê ${txtNotas(j[0])}</span>${j.slice(1).map(x => `<span class="ou">ou ${txtNotas(x)}</span>`).join('')}</span>` : ''}`;
}
function linhaPag(x, i, c) {
  let notas = '';
  if (x.forma === 'dinheiro') {
    const outros = r2(S.pag.pags.reduce((s, y, j) => s + (j === i ? 0 : num(y.valor)), 0));
    const resta = r2(Math.max(0, c.total - outros));
    const cedulas = [5, 10, 20, 50, 100, 200].filter(v => v > resta).slice(0, 3);
    notas = `<div class="notas"><span class="muted pequeno">Cliente deu:</span>${resta > 0 ? `<button data-a="pagNota" data-ix="${i}" data-v="${resta}">Exato</button>` : ''}
      ${cedulas.map(v => `<button data-a="pagNota" data-ix="${i}" data-v="${v}">${brl(v)}</button>`).join('')}</div>`;
  }
  const mesma = S.pag.pags.filter(y => y.forma === x.forma), n = mesma.length > 1 ? ` ${mesma.indexOf(x) + 1}` : '';
  return `<div class="pag-linha"><span class="nome">${svg(FORMAS[x.forma][0], 'p')}${FORMAS[x.forma][1]}${n}</span>
      <input class="input" inputmode="decimal" value="${esc(x.valor)}" data-i="pagVal" data-ix="${i}" ${i === S.pag.foco ? 'data-foco' : ''} aria-label="Valor em ${FORMAS[x.forma][1]}${n}">
      <button class="lixo" data-a="pagDel" data-ix="${i}" aria-label="Tirar ${FORMAS[x.forma][1]}${n}">${svg('trash')}</button></div>${notas}`;
}
function atualizarPag() {
  const c = calcPag(), cx = caixaAberto();
  $('#pag-total').textContent = brl(c.total);
  const r = $('#pag-resumo');
  r.className = 'resumo-pag ' + c.estado; r.innerHTML = resumoPagHtml(c);
  $('#pag-ok').disabled = !(c.pode && cx);
}
A.pagTipo = d => { S.pag.tipo = d.t; repintarTopo(); };
I.pagDesc = (d, el) => { S.pag.desc = el.value; atualizarPag(); };
I.pagVal = (d, el) => { S.pag.pags[+d.ix].valor = el.value; atualizarPag(); };
// cada toque numa forma abre uma linha nova (dá para pagar com 2 Pix, 2 cartões...), já com o que falta
A.pagAdd = d => {
  const c = calcPag(), falta = r2(c.total - c.pago);
  S.pag.pags.push({ forma: d.f, valor: falta > 0 ? fmtNum(falta) : '' });
  S.pag.foco = d.f === 'dinheiro' && !S.pag.pags.slice(0, -1).length ? null : S.pag.pags.length - 1;
  repintarTopo();
};
A.pagNota = d => { S.pag.pags[+d.ix].valor = fmtNum(+d.v); repintarTopo(); };
A.pagDel = d => { S.pag.pags.splice(+d.ix, 1); repintarTopo(); };

// divide um valor entre partes proporcionais, sem perder centavos
function repartir(valor, pesos) {
  const totalPeso = pesos.reduce((s, x) => s + x, 0);
  let resto = r2(valor);
  return pesos.map((w, i) => {
    if (i === pesos.length - 1) return r2(resto);
    const v = r2(totalPeso ? valor * w / totalPeso : valor / pesos.length);
    resto = r2(resto - v); return v;
  });
}
A.pagConfirmar = async (d, el) => {
  const pagoAgora = S.pag?.manterCozinha && S.pag.ids.length === 1 ? S.pag.ids[0] : null;
  const c = calcPag(), cx = caixaAberto();
  if (!c.pode || !cx) return;
  el.disabled = true;
  const pags = S.pag.pags.map(x => ({ forma: x.forma, valor: r2(num(x.valor)) })).filter(x => x.valor > 0);
  const peds = c.peds;
  const grupo = peds.length > 1 ? uid() : null;
  const descs = repartir(c.d, peds.map(p => +p.subtotal));
  const totais = peds.map((p, i) => r2(+p.subtotal - descs[i]));
  const pesos = c.total > 0 ? totais : peds.map(p => +p.subtotal);
  const porForma = pags.map(x => repartir(x.valor, pesos));
  const trocos = repartir(c.troco, pesos);
  const agora = agoraISO();
  try {
    for (let i = 0; i < peds.length; i++) {
      // grava só se a comanda não mudou de valor; se a cozinha só marcou pronto, tenta de novo
      const feitas = peds.slice(0, i).map(tituloTxt);
      const aviso = m => new Error(m + (feitas.length ? ` Já recebidas: ${feitas.join(', ')}.` : ''));
      for (let tentativa = 0; ; tentativa++) {
        const atual = tentativa ? await db.pedido(peds[i].id) : peds[i];
        if (!emAberto(atual)) throw aviso(`${tituloTxt(peds[i])} já foi recebida ou cancelada em outro aparelho.`);
        if (r2(+atual.subtotal) !== r2(+peds[i].subtotal)) throw aviso(`${tituloTxt(peds[i])} mudou agora há pouco (alguém pôs ou tirou item). Confira o valor e receba de novo.`);
        try {
          await salvarPedido(peds[i].id, {
            pago: true, pago_em: agora, pago_por: S.me.nome, caixa_id: cx.id, pagamento_grupo: grupo,
            desconto: descs[i], total: totais[i], troco: trocos[i],
            pagamentos: pags.map((x, j) => ({ forma: x.forma, valor: porForma[j][i] })).filter(x => x.valor > 0),
            ...(S.pag.manterCozinha ? {} : entregarAoPagar(atual)), // pagou = tudo entregue: sai da cozinha
          }, { versao: atual.versao || 0 });
          break;
        } catch (e) { if (e.message !== 'CONFLITO' || tentativa >= 4) throw e; }
      }
      S.sel.delete(peds[i].id);
    }
  } finally {
    await carregar('pedidos'); await fecharTodas(); render();
  }
  S.juntar = false;
  toast(`Recebido ${brl(c.total)}${c.troco ? ' · troco ' + brl(c.troco) : ''}`);
  // "Enviar e receber agora" de um delivery: depois de receber, pergunta do cadastro do cliente
  const pd = pagoAgora && pedido(pagoAgora);
  if (pd && ehDelivery(pd)) perguntarCadastroDelivery(pd);
};
A.cancelarBaixa = async d => {
  const todos = [...new Map([...(S.vc?.peds || []), ...S.pedidosCaixa, ...S.pedidos].map(x => [x.id, x])).values()];
  const p = todos.find(x => x.id === d.id); if (!p) return;
  const cx = p.caixa_id && caixaDe(p.caixa_id);
  if (cx && travado(cx.id)) return;
  const grupo = p.pagamento_grupo ? todos.filter(x => x.pagamento_grupo === p.pagamento_grupo) : [p];
  const msg = grupo.length > 1
    ? `Cancelar a venda de ${grupo.length} comandas recebidas juntas (${grupo.map(tituloTxt).join(', ')})? Elas voltam para as comandas abertas.`
    : `Cancelar a venda de ${tituloTxt(p)}? Ela volta para as comandas abertas.`;
  if (!confirm(msg)) return;
  for (const x of grupo) {
    // volta a ficar aberta e, se o recebimento tinha tirado da cozinha, volta para a cozinha como estava
    const atual = (await db.pedido(x.id)) || x;
    await salvarPedido(x.id, { pago: false, pago_em: null, pago_por: null, caixa_id: null, pagamento_grupo: null, pagamentos: [], troco: 0, desconto: 0, total: atual.subtotal,
      ...voltarParaCozinha(atual) });
  }
  if (cx && cx.fechado_em) await refazerResumo(cx.id);
  await carregar('pedidos'); await atualizarVc();
  if (S.ev && S.ev.ids.includes(p.id)) { S.ev = null; fecharSheet(); }
  render(); repintarDinamicas();
  toast(grupo.length > 1 ? `${grupo.length} comandas abertas de novo` : 'Recebimento desfeito');
};

// ============================================================
//  Tela: Relatórios
// ============================================================
// A lanchonete abre quase só sexta, sábado e domingo: o resumo gira em torno do fim de semana.
const DIA = 864e5;
// dia de trabalho: o que acontece até as 5h da manhã conta no dia anterior (noite que passa da meia-noite)
const VIRADA = 5, HV = VIRADA * 36e5;
const tTrab = iso => new Date(new Date(iso).getTime() - HV);
const fimReal = d => new Date(d.getTime() + HV);
const meiaNoite = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const maisDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
// sábado do fim de semana atual (ou do último, se hoje for dia de semana)
const sextaDe = d => { const x = meiaNoite(d); return maisDias(x, -((x.getDay() + 2) % 7)); };
const ddmm = d => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
const SEMANAL = ['fds', 'fdsAnt', '4fds', 'hoje', 'ontem'];
function periodo(k) {
  const d0 = meiaNoite(tTrab(new Date())), sex = sextaDe(d0);
  switch (k) {
    case 'fds': return [sex, maisDias(sex, 3)];
    case 'fdsAnt': return [maisDias(sex, -7), maisDias(sex, -4)];
    case '4fds': return [maisDias(sex, -21), maisDias(sex, 3)];
    case 'hoje': return [d0, maisDias(d0, 1)];
    case 'ontem': return [maisDias(d0, -1), d0];
    case 'mes': return [new Date(d0.getFullYear(), d0.getMonth(), 1), maisDias(d0, 1)];
    default: {
      const [a, b] = [S.rel.ini, S.rel.fim].map(s => { const [y, m, dd] = s.split('-').map(Number); return new Date(y, m - 1, dd); });
      return [a, maisDias(b, 1)];
    }
  }
}
// período de comparação: o mesmo pedaço uma semana (ou N semanas) antes
function anterior(k, ini, fim) {
  const dias = Math.round((fim - ini) / DIA);
  const volta = SEMANAL.includes(k) ? Math.ceil(dias / 7) * 7 : dias;
  return [maisDias(ini, -volta), maisDias(fim, -volta)];
}
async function carregarRelatorio() {
  S.rel.carregando = true; if (S.view === 'relatorios') render();
  try {
    const [ini, fim] = periodo(S.rel.periodo);
    const [aIni] = anterior(S.rel.periodo, ini, fim);
    const tIni = maisDias(sextaDe(maisDias(fim, -1)), -7 * 7); // 8 fins de semana para a tendência
    const de = new Date(Math.min(aIni, tIni, ini));
    const todos = await db.pedidosPagosPeriodo(fimReal(de).toISOString(), fimReal(fim).toISOString());
    S.rel.dados = { todos, ini, fim };
  } finally { S.rel.carregando = false; if (S.view === 'relatorios') render(); }
}
const entre = (peds, a, b) => peds.filter(p => { const t = tTrab(p.pago_em); return t >= a && t < b; });
function numerosDe(peds) {
  const r = resumoCaixa(peds, 0);
  return { ...r, itens: peds.reduce((s, p) => s + p.itens.reduce((a, i) => a + i.qtd, 0), 0), medio: r.vendas ? r2(r.total / r.vendas) : 0 };
}
// variação contra o período anterior; sem base para comparar, não mostra nada
function delta(atual, antes, txt) {
  if (!antes) return '';
  const pct = Math.round((atual - antes) / antes * 100);
  const cls = pct > 0 ? 'sobe' : pct < 0 ? 'desce' : '';
  return `<small class="delta ${cls}">${pct > 0 ? '▲' : pct < 0 ? '▼' : '='} ${Math.abs(pct)}% ${txt}</small>`;
}
// número curto para caber em cima da coluna (o valor inteiro aparece ao tocar/passar o mouse)
const curto = v => v >= 1000 ? (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : String(Math.round(v));
// lista com barra: nome e valor em cima, barra fina embaixo (nada cortado no celular)
const hbarras = linhas => {
  const max = Math.max(...linhas.map(l => l.v), 0) || 1;
  return `<div class="hbarras">${linhas.map(l => `<div class="hb" title="${l.n}: ${l.txt}">
    <div class="hb-topo"><span class="hb-n">${l.ic ? svg(l.ic, 'p') : ''}${l.rank ? `<i>${l.rank}</i>` : ''}<span class="hb-t">${l.n}</span></span>
      <span class="hb-v"><b>${l.txt}</b>${l.sub ? ` <small>${l.sub}</small>` : ''}</span></div>
    <span class="hb-trilho"><span class="hb-barra" style="width:${l.v ? Math.max(l.v / max * 100, 1.5) : 0}%"></span></span></div>`).join('')}</div>`;
};
// colunas: todas cinza, a que importa na cor da marca; valor curto em cima de cada uma
function colunas(cols, { destaque = -1, fmt = brl, media = false } = {}) {
  const max = Math.max(...cols.map(c => c.v), 0) || 1;
  const comV = cols.filter(c => c.v), avg = comV.length ? comV.reduce((s2, c) => s2 + c.v, 0) / comV.length : 0;
  return `<div class="graf" style="--n:${cols.length}">
    <div class="graf-plot">
      ${media && avg ? `<div class="graf-media" style="bottom:${avg / max * 100}%"></div>` : ''}
      ${cols.map((c, i) => `<div class="gcol ${i === destaque ? 'dest' : ''}" title="${esc(c.n)}: ${fmt(c.v)}${c.extra ? ' · ' + c.extra : ''}">
        <span class="gbar ${c.v ? '' : 'zero'}" style="height:${c.v ? Math.max(c.v / max * 100, 2) : 0}%"><b>${c.v ? curto(c.v) : ''}</b></span></div>`).join('')}
    </div>
    <div class="graf-x">${cols.map((c, i) => `<span class="${i === destaque ? 'dest' : ''}">${c.n}</span>`).join('')}</div></div>`;
}
VIEWS.relatorios = () => {
  const P = { hoje: 'Hoje', fds: 'Este fim de semana', fdsAnt: 'Fim de semana passado', '4fds': '4 fins de semana', mes: 'Este mês', custom: 'Escolher datas' };
  let corpo = '';
  const D = S.rel.dados;
  if (S.rel.carregando && !D) corpo = vazio('clock', 'Carregando…');
  else if (D) {
    const { ini, fim } = D, k = S.rel.periodo;
    const peds = entre(D.todos, ini, fim);
    const [aIni, aFim] = anterior(k, ini, fim);
    const r = numerosDe(peds), a = numerosDe(entre(D.todos, aIni, aFim));
    const comp = ['fds', 'fdsAnt'].includes(k) ? 'vs. fim de semana anterior' : k === '4fds' ? 'vs. 4 anteriores' : k === 'hoje' ? 'vs. mesmo dia semana passada' : 'vs. período anterior';
    // sábado, domingo e dias de semana
    const porDia = { 5: [], 6: [], 0: [], x: [] };
    peds.forEach(p => { const w = tTrab(p.pago_em).getDay(); ([5, 6, 0].includes(w) ? porDia[w] : porDia.x).push(p); });
    const nd = ps => numerosDe(ps);
    const sex = nd(porDia[5]), sab = nd(porDia[6]), dom = nd(porDia[0]), sem = nd(porDia.x);
    // movimento por hora (hora em que a comanda foi lançada)
    const horas = {};
    peds.forEach(p => { let h = new Date(p.criado_em || p.pago_em).getHours(); if (h < VIRADA) h += 24; horas[h] = (horas[h] || 0) + 1; });
    const hs = Object.keys(horas).map(Number);
    const h0 = hs.length ? Math.min(...hs) : 0, h1 = hs.length ? Math.max(...hs) : -1;
    const colHoras = []; for (let h = h0; h <= h1; h++) colHoras.push({ n: `${h % 24}h`, v: horas[h] || 0 });
    const pico = colHoras.reduce((m, c) => c.v > m.v ? c : m, { v: 0 });
    // últimos 8 fins de semana
    const ultSex = sextaDe(maisDias(fim, -1));
    const tend = []; for (let i = 7; i >= 0; i--) { const s0 = maisDias(ultSex, -7 * i); const ps = entre(D.todos, s0, maisDias(s0, 3)); tend.push({ n: ddmm(s0), v: r2(ps.reduce((s, p) => s + +p.total, 0)), extra: plural(ps.length, 'venda', 'vendas') }); }
    // produtos
    const mais = {};
    peds.forEach(p => p.itens.forEach(i => { const m = (mais[i.nome] = mais[i.nome] || { q: 0, v: 0 }); m.q += i.qtd; m.v += i.preco * i.qtd; }));
    const ordV = S.rel.ordem === 'v';
    const todosMais = Object.entries(mais).sort((x, y) => ordV ? y[1].v - x[1].v : y[1].q - x[1].q);
    const top = S.rel.todos ? todosMais : todosMais.slice(0, 10);
    const naoVendeu = S.produtos.filter(x => x.ativo && !mais[x.nome]).map(x => x.nome).sort((a2, b2) => a2.localeCompare(b2, 'pt-BR'));
    const dias = diaADia(peds);
    const deliv = peds.filter(ehDelivery), balc = peds.filter(p => !ehDelivery(p));
    const somaT = ps => r2(ps.reduce((s, p) => s + +p.total, 0));
    const umDia = Math.round((fim - ini) / DIA) <= 1; // hoje / um dia só: sem blocos de fim de semana
    if (S.rel.aba === 'cadastro') corpo = relCadastro();
    else if (S.rel.aba === 'clientes') corpo = relClientes(D, peds);
    else if (S.rel.aba === 'grupos') corpo = relGrupos(D, peds);
    else {
      const blocoDias = !umDia && dias.length > 1 ? `<section class="rel-bloco"><h3 class="subtitulo">Dia a dia <span class="conta">${dias.length}</span></h3>
        <div class="lista-c">${dias.map(d => `<button class="linha-c" data-a="relDia" data-k="${d.k}"><span class="meio"><b>${dataCurta(d.dia)}</b>
          <span>${plural(d.n.vendas, 'venda', 'vendas')} · média ${brl(d.n.medio)}</span></span><span class="fim">${brl(d.n.total)}</span>${svg('chevron', 'p')}</button>`).join('')}</div></section>` : '';
      const diaFds = (nome, x) => `<div class="${x.vendas ? '' : 'zero'}"><span>${nome}</span><b>${brl(x.total)}</b><small>${plural(x.vendas, 'venda', 'vendas')}</small></div>`;
      const blocoFds = umDia ? '' : `<section class="rel-bloco"><h3 class="subtitulo">Sexta, sábado e domingo</h3>
        <div class="rel-fds">${diaFds('Sexta', sex)}${diaFds('Sábado', sab)}${diaFds('Domingo', dom)}</div>
        ${sem.vendas ? `<p class="muted pequeno rel-nota">Fora do fim de semana: <b>${brl(sem.total)}</b> em ${plural(sem.vendas, 'venda', 'vendas')}.</p>` : ''}</section>`;
      corpo = `${r.vendas ? '' : `<div class="obs" style="margin-bottom:12px">${svg('info', 'p')}Nenhuma venda nesse período.</div>`}
      <section class="rel-hero">
        <div class="rh-fat"><span>Faturamento</span><b>${brl(r.total)}</b>${delta(r.total, a.total, comp)}</div>
        <div class="rh-mini">
          <div><span>Vendas</span><b>${r.vendas}</b>${delta(r.vendas, a.vendas, comp)}</div>
          <div><span>Valor médio</span><b>${brl(r.medio)}</b>${delta(r.medio, a.medio, comp)}</div>
          <div><span>Itens</span><b>${r.itens}</b>${delta(r.itens, a.itens, comp)}</div></div>
        ${r.entregas || r.descontos ? `<p class="rh-partes"><span>Em produtos <b>${brl(r2(r.total - r.entregas))}</b></span><span>Taxas de entrega <b>${brl(r.entregas)}</b></span>${r.descontos ? `<span>Descontos <b>− ${brl(r.descontos)}</b></span>` : ''}</p>` : ''}
      </section>
      <div class="rel-grade">
        ${blocoDias}
        <section class="rel-bloco"><h3 class="subtitulo">Formas de pagamento</h3>
          <div class="cartao">${hbarras(Object.entries(FORMAS).map(([f, [ic, n]]) => ({ n, ic, v: r.formas[f] || 0, txt: brl(r.formas[f] || 0), sub: `${r.total ? Math.round((r.formas[f] || 0) / r.total * 100) : 0}%` })))}</div></section>
        ${blocoFds}
        <section class="rel-bloco"><h3 class="subtitulo">Mesa e balcão × delivery</h3>
          <div class="cartao">${hbarras([{ n: 'Mesa e balcão', ic: 'store', v: somaT(balc), txt: brl(somaT(balc)), sub: plural(balc.length, 'venda', 'vendas') }, { n: 'Delivery', ic: 'bike', v: somaT(deliv), txt: brl(somaT(deliv)), sub: plural(deliv.length, 'venda', 'vendas') }])}</div></section>
        ${umDia ? '' : `<section class="rel-bloco largo"><h3 class="subtitulo">Últimos fins de semana</h3>
          <div class="cartao">${colunas(tend, { destaque: 7, media: true })}<p class="muted pequeno legenda-g">Total vendido em cada fim de semana, em reais. Em vermelho, o escolhido. A linha tracejada é a média: <b>${brl(tend.filter(t => t.v).reduce((s2, t, _, a2) => s2 + t.v / a2.length, 0))}</b>.</p></div></section>`}
        ${colHoras.length ? `<section class="rel-bloco largo"><h3 class="subtitulo">Movimento por hora</h3>
          <div class="cartao">${colunas(colHoras, { fmt: v => plural(v, 'comanda', 'comandas'), destaque: colHoras.indexOf(pico) })}<p class="muted pequeno legenda-g">Comandas lançadas em cada hora. Mais movimento às <b>${pico.n}</b>.</p></div></section>` : ''}
        <section class="rel-bloco largo"><div class="cabeca-sub"><h3 class="subtitulo">Mais vendidos</h3>
          ${todosMais.length ? `<div class="seg-tela mini-seg" role="group" aria-label="Ordenar"><button data-a="relOrdem" data-k="q" aria-pressed="${!ordV}">Quantidade</button><button data-a="relOrdem" data-k="v" aria-pressed="${ordV}">Valor</button></div>` : ''}</div>
          ${top.length ? `<div class="cartao">${hbarras(top.map(([n, m], i) => ({ n: esc(n), rank: i + 1, v: ordV ? m.v : m.q, txt: ordV ? brl(m.v) : `${m.q}×`, sub: ordV ? `${m.q}×` : brl(m.v) })))}
            ${todosMais.length > 10 ? `<button class="btn suave peq bloco rel-todos" data-a="relTodos">${S.rel.todos ? 'Mostrar só os 10 primeiros' : `Ver todos os ${todosMais.length} produtos vendidos`}</button>` : ''}</div>` : vazio('box', 'Sem vendas no período')}
          ${r.vendas && naoVendeu.length ? `<details class="cartao nao-vendeu"><summary><b>Não vendeu nenhuma vez</b> <span class="conta">${naoVendeu.length}</span><small>produtos do cardápio sem venda nesse período</small></summary>
            <p>${naoVendeu.map(esc).join(' · ')}</p></details>` : ''}</section>
      </div>
      <p class="muted pequeno rel-rodape">Os valores contam pela data do recebimento. O que é recebido até as ${VIRADA}h da manhã conta no dia anterior.</p>`;
    }
  }
  const ABAS = { resumo: 'Resumo', clientes: 'Por cliente', grupos: 'Por grupo', ...(S.me.papel === 'admin' ? { cadastro: 'Cadastrados' } : {}) };
  if (!ABAS[S.rel.aba]) S.rel.aba = 'resumo';
  if (S.rel.aba === 'cadastro' && !D) corpo = relCadastro();
  const pronto = (D || S.rel.aba === 'cadastro') && !(S.rel.carregando && !D && S.rel.aba !== 'cadastro');
  const semPer = S.rel.aba === 'cadastro';
  return `<div class="rel-cab"><div><h2>Relatórios</h2>
      <p class="rel-quando">${semPer ? 'Lista de clientes' : D ? periodoTxt(D) : 'Carregando…'}${S.rel.carregando && D ? ' · atualizando…' : ''}</p></div>
      ${pronto ? `<button class="btn suave rel-enviar" data-a="relEnviar">${svg('share', 'p')}Enviar</button>` : ''}</div>
    <nav class="rel-abas" aria-label="Tipo de relatório">${Object.entries(ABAS).map(([k, n]) => `<button data-a="relAba" data-k="${k}" aria-current="${S.rel.aba === k ? 'page' : 'false'}">${n}</button>`).join('')}</nav>
    ${semPer ? '' : `<div class="rel-per">${Object.entries(P).map(([k, n]) => `<button class="${S.rel.periodo === k ? 'sel' : ''}" data-a="relPer" data-k="${k}" aria-pressed="${S.rel.periodo === k}">${n}</button>`).join('')}</div>`}
    ${S.rel.periodo === 'custom' && !semPer ? `<div class="grade-2 rel-datas">
      <label class="campo"><span>De</span><input class="input" type="date" value="${S.rel.ini}" data-c="relIni"></label>
      <label class="campo"><span>Até</span><input class="input" type="date" value="${S.rel.fim}" data-c="relFim"></label></div>` : ''}
    <div class="rel-corpo">${corpo}</div>`;
};
// ---------- dia a dia ----------
const chaveDia = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function diaADia(peds) {
  const m = new Map();
  peds.forEach(p => { const d = meiaNoite(tTrab(p.pago_em)), k = chaveDia(d); if (!m.has(k)) m.set(k, { k, dia: d, ps: [] }); m.get(k).ps.push(p); });
  return [...m.values()].sort((a, b) => b.dia - a.dia).map(x => ({ ...x, n: numerosDe(x.ps) }));
}
const itensTxt = p => p.itens.map(i => `${i.qtd}× ${esc(i.nome)}`).join(', ');
A.relDia = d => {
  S.relDia = d.k;
  abrirSheet(() => {
    const D = S.rel.dados; if (!D) return cab('Dia');
    const x = diaADia(entre(D.todos, D.ini, D.fim)).find(y => y.k === S.relDia);
    if (!x) return cab('Dia') + vazio('clock', 'Sem vendas nesse dia');
    const ps = [...x.ps].sort((a, b) => a.pago_em.localeCompare(b.pago_em));
    return `${cab(dataCurta(x.dia), plural(x.n.vendas, 'venda', 'vendas'))}
      <div class="numeros painel-n" style="margin-top:0">
        <div class="destaque"><span>Vendido</span><b>${brl(x.n.total)}</b></div>
        <div><span>Vendas</span><b>${x.n.vendas}</b></div>
        <div><span>Valor médio</span><b>${brl(x.n.medio)}</b></div>
        <div><span>Itens</span><b>${x.n.itens}</b></div></div>
      <div class="cartao" style="margin-top:12px">${hbarras(Object.entries(FORMAS).map(([f, [ic, n]]) => ({ n, ic, v: x.n.formas[f] || 0, txt: brl(x.n.formas[f] || 0) })))}</div>
      <h4 class="subtitulo">Cada comanda</h4>
      <div class="lista-c">${ps.map(p => `<div class="linha-c"><span class="meio"><b>#${p.numero} · ${esc(p.cliente_nome || p.mesa || 'Sem nome')}${ehDelivery(p) ? ' · delivery' : ''}</b>
        <span>${hora(p.pago_em)} · ${formasTxt([p])} · ${itensTxt(p)}</span></span><span class="fim">${brl(p.total)}</span></div>`).join('')}</div>`;
  }, { dinamica: true });
};
A.relOrdem = d => { S.rel.ordem = d.k; render(); };
A.relTodos = () => { S.rel.todos = !S.rel.todos; render(); };
// ---------- compras por cliente (cadastro ou nome escrito na comanda) ----------
function chaveCliente(p) {
  const x = (p.cliente_id && S.clientes.find(c => c.id === p.cliente_id)) || clientePorNome(p.cliente_nome);
  if (x) return { k: 'id:' + x.id, nome: x.nome, cad: true };
  const n = normNome(p.cliente_nome);
  return n ? { k: 'n:' + n, nome: p.cliente_nome.trim(), cad: false } : null;
}
function comprasPorCliente(peds) {
  const m = new Map();
  peds.forEach(p => {
    const ch = chaveCliente(p); if (!ch) return;
    const c = m.get(ch.k) || { ...ch, total: 0, compras: 0, prods: {}, datas: [] };
    c.total = r2(c.total + +p.total); c.compras++; c.datas.push(p.pago_em);
    p.itens.forEach(i => { const q = (c.prods[i.nome] = c.prods[i.nome] || { q: 0, v: 0 }); q.q += i.qtd; q.v = r2(q.v + i.preco * i.qtd); });
    m.set(ch.k, c);
  });
  return [...m.values()].sort((a, b) => b.total - a.total);
}
function blocoClientes(peds) {
  const lista = comprasPorCliente(peds);
  if (!lista.length) return vazio('users', 'Nenhuma venda com nome de cliente');
  const semCad = lista.filter(c => !c.cad).length;
  return `<div class="lista-c">${lista.map(c => {
    const top = Object.entries(c.prods).sort((a, b) => b[1].q - a[1].q).slice(0, 2).map(([n, x]) => `${x.q}× ${esc(n)}`).join(', ');
    return `<button class="linha-c" data-a="relEscolherCli" data-k="${esc(c.k)}"><span class="meio"><b>${esc(c.nome)}${c.cad ? '' : ' <small class="muted">(sem cadastro)</small>'}</b>
      <span>${plural(c.compras, 'compra', 'compras')} · ${top}</span></span><span class="fim">${brl(c.total)}</span>${svg('chevron', 'p')}</button>`;
  }).join('')}</div>
  ${semCad ? `<p class="muted pequeno" style="margin:8px 2px 0">${plural(semCad, 'nome ainda não está cadastrado', 'nomes ainda não estão cadastrados')}: toque para cadastrar.</p>` : ''}`;
}
A.relCliente = d => {
  S.relCli = d.k;
  abrirSheet(() => {
    const D = S.rel.dados; if (!D) return cab('Cliente');
    const c = comprasPorCliente(entre(D.todos, D.ini, D.fim)).find(x => x.k === S.relCli);
    if (!c) return cab('Cliente') + vazio('user', 'Sem compras no período');
    const prods = Object.entries(c.prods).sort((a, b) => b[1].v - a[1].v);
    return `${cab(esc(c.nome), `${dataCurta(D.ini)}${Math.round((D.fim - D.ini) / DIA) > 1 ? ' até ' + dataCurta(maisDias(D.fim, -1)) : ''}`)}
      <div class="numeros painel-n" style="margin-top:0">
        <div class="destaque"><span>Comprou</span><b>${brl(c.total)}</b></div>
        <div><span>Compras</span><b>${c.compras}</b></div>
        <div><span>Média por compra</span><b>${brl(r2(c.total / c.compras))}</b></div>
        <div><span>Última</span><b>${dataHora(c.datas.sort().pop())}</b></div></div>
      <h4 class="subtitulo">O que comprou</h4>
      <div class="cartao">${hbarras(prods.map(([n, x]) => ({ n: esc(n), v: x.v, txt: brl(x.v), sub: `${x.q}×` })))}</div>
      ${c.cad ? '' : `<div class="rodape-sheet"><button class="btn marca gg bloco" data-a="relCadastrar" data-nome="${esc(c.nome)}">${svg('plus')}Cadastrar ${esc(c.nome)}</button>
        <p class="muted pequeno" style="margin:0;text-align:center">As próximas compras com esse nome já contam para o cadastro.</p></div>`}`;
  }, { dinamica: true });
};
A.relCadastrar = async (d, el) => {
  el.disabled = true;
  let x = clientePorNome(d.nome);
  if (!x) { x = await db.insert('clientes', { nome: d.nome.trim().replace(/\s+/g, ' ') }); S.clientes.push(x); }
  if (S.rel.cli === 'n:' + normNome(d.nome)) S.rel.cli = 'id:' + x.id;
  S.relCli = 'id:' + x.id; toast(`${x.nome} cadastrado`); render(); repintarDinamicas();
};
const dataCurta = d => d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '');
A.relPer = d => { S.rel.periodo = d.k; carregarRelatorio(); };
A.relEscolherCli = d => { S.rel.cli = d.k; if (!d.k) S.rel.busca = ''; render(); window.scrollTo(0, 0); };
// busca de cliente no relatório: quem comprou no período e, depois, cadastrados sem compra
function listaRelCli(peds) {
  const t = normNome(S.rel.busca || '');
  if (!t) return blocoClientes(peds);
  const lista = comprasPorCliente(peds).filter(c => normNome(c.nome).includes(t));
  const sem = S.clientes.filter(c => normNome(c.nome).includes(t) && !lista.some(x => x.k === 'id:' + c.id)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  if (!lista.length && !sem.length) return vazio('search', 'Nenhum cliente com esse nome', 'Confira a escrita ou escolha outro período.');
  return `${lista.length ? blocoClientes(peds.filter(p => { const ch = chaveCliente(p); return ch && lista.some(c => c.k === ch.k); })) : ''}
    ${sem.length ? `<p class="muted pequeno" style="margin:12px 2px 6px">Cadastrados sem compra nesse período</p><div class="lista-c">${sem.map(c => `<button class="linha-c" data-a="relEscolherCli" data-k="id:${c.id}"><span class="meio"><b>${esc(c.nome)}</b><span>nenhuma compra no período</span></span>${svg('chevron', 'p')}</button>`).join('')}</div>` : ''}`;
}
I.relBusca = (d, el) => { S.rel.busca = el.value; const l = document.getElementById('rel-cli-lista'); if (l && S.rel.peds) l.innerHTML = listaRelCli(S.rel.peds); };
A.relAba = d => { S.rel.aba = d.k; render(); };
C.relCliSel = (d, el) => { S.rel.cli = el.value; render(); };
const periodoTxt = D => `${dataCurta(D.ini)}${Math.round((D.fim - D.ini) / DIA) > 1 ? ' até ' + dataCurta(maisDias(D.fim, -1)) : ''}`;
// ---------- relatório por cliente: todos ou um só ----------
function relClientes(D, peds) {
  const lista = comprasPorCliente(peds);
  const comNome = r2(lista.reduce((s2, c) => s2 + c.total, 0)), semNome = peds.filter(p => !chaveCliente(p));
  const outros = S.clientes.filter(c => !lista.some(x => x.k === 'id:' + c.id)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  if (S.rel.cli && !lista.some(c => c.k === S.rel.cli) && !outros.some(c => 'id:' + c.id === S.rel.cli)) S.rel.cli = '';
  S.rel.peds = peds;
  const sel = S.rel.cli ? `<button class="btn suave voltar-cli" data-a="relEscolherCli" data-k="">${svg('chevron', 'p')}Todos os clientes</button>`
    : `<label class="busca-cli">${svg('search', 'p')}<input class="input" type="search" placeholder="Buscar cliente pelo nome" value="${esc(S.rel.busca || '')}" data-i="relBusca" aria-label="Buscar cliente pelo nome" autocomplete="off"></label>`;
  if (!S.rel.cli) return `${sel}
    <div class="numeros painel-n" style="margin-top:0">
      <div class="destaque"><span>Vendido com nome de cliente</span><b>${brl(comNome)}</b></div>
      <div><span>Clientes</span><b>${lista.length}</b></div>
      <div><span>Média por cliente</span><b>${brl(lista.length ? r2(comNome / lista.length) : 0)}</b></div>
      <div><span>Vendas sem nome</span><b>${semNome.length}</b></div></div>
    <h3 class="subtitulo">Quanto cada um comprou</h3><div id="rel-cli-lista">${listaRelCli(peds)}</div>`;
  const c = lista.find(x => x.k === S.rel.cli);
  const nome = c?.nome || outros.find(x => 'id:' + x.id === S.rel.cli)?.nome || '';
  if (!c) return `${sel}${vazio('user', `${esc(nome)} não comprou nesse período`, 'Escolha outro período acima.')}`;
  const compras = peds.filter(p => chaveCliente(p)?.k === c.k).sort((a, b) => b.pago_em.localeCompare(a.pago_em));
  const prods = Object.entries(c.prods).sort((a, b) => b[1].v - a[1].v);
  return `${sel}
    <div class="numeros painel-n" style="margin-top:0">
      <div class="destaque"><span>${esc(c.nome)} comprou</span><b>${brl(c.total)}</b></div>
      <div><span>Compras</span><b>${c.compras}</b></div>
      <div><span>Média por compra</span><b>${brl(r2(c.total / c.compras))}</b></div>
      <div><span>Última</span><b>${dataHora(compras[0]?.pago_em)}</b></div></div>
    <h3 class="subtitulo">O que comprou</h3>
    <div class="cartao">${hbarras(prods.map(([n, x]) => ({ n: esc(n), v: x.v, txt: brl(x.v), sub: `${x.q}×` })))}</div>
    <h3 class="subtitulo">Cada compra <span class="conta">${compras.length}</span></h3>
    <div class="lista-c">${compras.map(p => `<button class="linha-c" data-a="abrirComanda" data-id="${p.id}"><span class="meio"><b>${dataHora(p.pago_em)} · #${p.numero}</b>
      <span>${esc(p.itens.map(i => `${i.qtd}× ${i.nome}`).join(', '))} · ${esc(formasTxt([p]))}</span></span><span class="fim">${brl(p.total)}</span></button>`).join('')}</div>
    ${c.cad ? '' : `<button class="btn suave bloco" style="margin-top:12px" data-a="relCadastrar" data-nome="${esc(c.nome)}">${svg('plus', 'p')}Cadastrar ${esc(c.nome)}</button>`}`;
}
// ---------- vendas por grupo (categoria do produto) ----------
function grupoDoItem(i) {
  const pr = S.produtos.find(p => p.id === i.produto_id) || S.produtos.find(p => p.nome === i.nome);
  return pr?.categoria || i.categoria || 'Outros';
}
function relGrupos(D, peds) {
  const g = {};
  peds.forEach(p => p.itens.forEach(i => {
    const n = grupoDoItem(i), x = (g[n] = g[n] || { v: 0, q: 0, prods: {} });
    const v = r2(i.preco * i.qtd); x.v = r2(x.v + v); x.q += i.qtd;
    const pr = (x.prods[i.nome] = x.prods[i.nome] || { q: 0, v: 0 }); pr.q += i.qtd; pr.v = r2(pr.v + v);
  }));
  const lista = Object.entries(g).sort((a, b) => b[1].v - a[1].v);
  const tot = r2(lista.reduce((s2, [, x]) => s2 + x.v, 0));
  if (!lista.length) return `${vazio('layers', 'Nenhuma venda nesse período')}`;
  return `
    <div class="cartao">${hbarras(lista.map(([n, x], i) => ({ n: esc(n), ic: iconeCat(n), rank: i + 1, v: x.v, txt: brl(x.v), sub: `${tot ? Math.round(x.v / tot * 100) : 0}% · ${x.q} ${x.q === 1 ? 'item' : 'itens'}` })))}</div>
    <h3 class="subtitulo">Produtos de cada grupo</h3>
    ${lista.map(([n, x]) => `<details class="grupo-rel"><summary>${svg(iconeCat(n), 'p')}<b>${esc(n)}</b><span>${brl(x.v)}</span></summary>
      <div class="lista-c">${Object.entries(x.prods).sort((a, b) => b[1].v - a[1].v).map(([pn, pr]) => `<div class="linha-c"><span class="meio"><b>${esc(pn)}</b><span>${pr.q}× vendidos</span></span><span class="fim">${brl(pr.v)}</span></div>`).join('')}</div></details>`).join('')}
    <p class="muted pequeno" style="margin-top:14px">Valores dos itens vendidos (sem taxa de entrega e antes de descontos).</p>`;
}
// ---------- clientes cadastrados (só Administrador): nome e informações ----------
function relCadastro() {
  const cs = [...S.clientes].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const comTaxa = cs.filter(c => c.taxa_entrega != null).length, gratis = cs.filter(c => c.taxa_entrega != null && !+c.taxa_entrega).length;
  return `<div class="numeros painel-n" style="margin-top:0">
      <div class="destaque"><span>Clientes cadastrados</span><b>${cs.length}</b></div>
      <div><span>Entrega grátis</span><b>${gratis}</b></div>
      <div><span>Entrega cobrada</span><b>${comTaxa - gratis}</b></div>
      <div><span>Sem taxa marcada</span><b>${cs.length - comTaxa}</b></div></div>
    ${cs.length ? `<div class="lista-c">${cs.map(c => `<button class="linha-c" data-a="editCli" data-id="${c.id}"><span class="meio"><b>${esc(c.nome)}</b>
      <span>${esc(infoCliente(c) || 'sem informações')}</span></span>${svg('chevron', 'p')}</button>`).join('')}</div>` : vazio('users', 'Nenhum cliente cadastrado')}`;
}
const infoCliente = c => [c.obs, c.taxa_entrega != null ? 'entrega ' + (+c.taxa_entrega ? brl(+c.taxa_entrega) : 'grátis') : ''].filter(Boolean).join(' · ');
// ---------- exportar o relatório da aba aberta: PDF (imprimir/salvar), WhatsApp ou texto ----------
// doc = { titulo, sub, secoes: [{ t, linhas: [[esquerda, direita, forte?]] }] }
function docRel() {
  const D = S.rel.dados, aba = S.rel.aba;
  if (aba === 'cadastro') {
    const cs = [...S.clientes].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    return { titulo: 'Clientes cadastrados', sub: `${cs.length} clientes · ${dataHora(agoraISO())}`,
      secoes: [{ t: 'Clientes', linhas: cs.map(c => [c.nome, infoCliente(c) || '-']) }] };
  }
  if (!D) return null;
  const peds = entre(D.todos, D.ini, D.fim), sub = periodoTxt(D);
  if (aba === 'grupos') {
    const g = {};
    peds.forEach(p => p.itens.forEach(i => { const n = grupoDoItem(i), x = (g[n] = g[n] || { v: 0, q: 0, prods: {} }); const v = r2(i.preco * i.qtd);
      x.v = r2(x.v + v); x.q += i.qtd; const pr = (x.prods[i.nome] = x.prods[i.nome] || { q: 0, v: 0 }); pr.q += i.qtd; pr.v = r2(pr.v + v); }));
    const lista = Object.entries(g).sort((a, b) => b[1].v - a[1].v), tot = r2(lista.reduce((s2, [, x]) => s2 + x.v, 0));
    return { titulo: 'Vendas por grupo', sub, secoes: [
      { t: 'Grupos', linhas: [...lista.map(([n, x]) => [`${n} (${x.q} ${x.q === 1 ? 'item' : 'itens'})`, `${brl(x.v)} · ${tot ? Math.round(x.v / tot * 100) : 0}%`]), ['Total dos itens', brl(tot), 1]] },
      ...lista.map(([n, x]) => ({ t: n, linhas: Object.entries(x.prods).sort((a, b) => b[1].v - a[1].v).map(([pn, pr]) => [`${pr.q}x ${pn}`, brl(pr.v)]) }))] };
  }
  if (aba === 'clientes') {
    const lista = comprasPorCliente(peds), c = S.rel.cli && lista.find(x => x.k === S.rel.cli);
    if (c) {
      const compras = peds.filter(p => chaveCliente(p)?.k === c.k).sort((a, b) => b.pago_em.localeCompare(a.pago_em));
      return { titulo: `Compras de ${c.nome}`, sub, secoes: [
        { t: 'Resumo', linhas: [['Comprou', brl(c.total), 1], ['Compras', String(c.compras)], ['Média por compra', brl(r2(c.total / c.compras))]] },
        { t: 'O que comprou', linhas: Object.entries(c.prods).sort((a, b) => b[1].v - a[1].v).map(([n, x]) => [`${x.q}x ${n}`, brl(x.v)]) },
        { t: 'Cada compra', linhas: compras.map(p => [`${dataHora(p.pago_em)} #${p.numero} · ${p.itens.map(i => `${i.qtd}x ${i.nome}`).join(', ')}`, brl(p.total)]) }] };
    }
    const comNome = r2(lista.reduce((s2, x) => s2 + x.total, 0));
    return { titulo: 'Vendas por cliente', sub, secoes: [
      { t: 'Resumo', linhas: [['Vendido com nome de cliente', brl(comNome), 1], ['Clientes', String(lista.length)], ['Vendas sem nome', String(peds.filter(p => !chaveCliente(p)).length)]] },
      { t: 'Quanto cada um comprou', linhas: lista.map(x => [`${x.nome}${x.cad ? '' : ' (sem cadastro)'} · ${plural(x.compras, 'compra', 'compras')}`, brl(x.total)]) }] };
  }
  const r = numerosDe(peds);
  const mais = {}; peds.forEach(p => p.itens.forEach(i => { const m = (mais[i.nome] = mais[i.nome] || { q: 0, v: 0 }); m.q += i.qtd; m.v += i.preco * i.qtd; }));
  const deliv = peds.filter(ehDelivery), somaT = ps => r2(ps.reduce((s2, p) => s2 + +p.total, 0));
  return { titulo: 'Resumo de vendas', sub, secoes: [
    { t: 'Números', linhas: [['Faturamento', brl(r.total), 1], ['Vendas', String(r.vendas)], ['Valor médio', brl(r.medio)], ['Itens vendidos', String(r.itens)],
      ...(r.entregas ? [['Em produtos', brl(r2(r.total - r.entregas))], ['Taxas de entrega', brl(r.entregas)]] : []), ...(r.descontos ? [['Descontos dados', brl(r.descontos)]] : [])] },
    { t: 'Formas de pagamento', linhas: Object.entries(FORMAS).map(([f, [, n]]) => [n, brl(r.formas[f] || 0)]) },
    { t: 'Mesa e balcão × delivery', linhas: [['Mesa e balcão', `${brl(somaT(peds.filter(p => !ehDelivery(p))))} · ${plural(peds.length - deliv.length, 'venda', 'vendas')}`], ['Delivery', `${brl(somaT(deliv))} · ${plural(deliv.length, 'venda', 'vendas')}`]] },
    ...(Math.round((D.fim - D.ini) / DIA) > 1 ? [{ t: 'Dia a dia', linhas: diaADia(peds).map(d => [`${dataCurta(d.dia)} · ${plural(d.n.vendas, 'venda', 'vendas')}`, brl(d.n.total)]) }] : []),
    { t: 'Mais vendidos', linhas: Object.entries(mais).sort((x, y) => S.rel.ordem === 'v' ? y[1].v - x[1].v : y[1].q - x[1].q).slice(0, S.rel.todos ? 999 : 15).map(([n, m]) => [`${m.q}x ${n}`, brl(m.v)]) }] };

}
const textoDoc = doc => [`*DEUS PROVERÁ · ${doc.titulo.toUpperCase()}*`, doc.sub,
  ...doc.secoes.flatMap(sc => sc.linhas.length ? ['', `*${sc.t}*`, ...sc.linhas.map(([a, b, f]) => f ? `*${a}: ${b}*` : `${a}: ${b}`)] : [])].join('\n');
function htmlDoc(doc) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
  <title>${esc(doc.titulo)} - Deus Proverá</title><style>
  @page { size: A4; margin: 14mm; } * { box-sizing: border-box; }
  body { font: 13px/1.45 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; color: #1a1a1a; margin: 0 auto; max-width: 780px; padding: 16px; }
  header { display: flex; align-items: center; gap: 14px; border-bottom: 3px solid #b3311c; padding-bottom: 10px; margin-bottom: 14px; }
  header img { width: 54px; height: 54px; border-radius: 50%; object-fit: cover; }
  h1 { font-size: 20px; margin: 0; } header p { margin: 2px 0 0; color: #555; }
  h2 { font-size: 14px; margin: 18px 0 6px; color: #b3311c; text-transform: uppercase; letter-spacing: .04em; break-after: avoid; }
  table { width: 100%; border-collapse: collapse; } td { padding: 5px 4px; border-bottom: 1px solid #e5e5e5; vertical-align: top; }
  td:last-child { text-align: right; white-space: nowrap; padding-left: 12px; font-variant-numeric: tabular-nums; } tr.f td { font-weight: 700; font-size: 15px; }
  tr { break-inside: avoid; } footer { margin-top: 18px; color: #777; font-size: 11px; text-align: center; }
  </style></head><body>
  <header><img src="${new URL('img/logo.jpg', location.href)}" alt=""><div><h1>Deus Proverá · ${esc(doc.titulo)}</h1><p>${esc(doc.sub)}</p></div></header>
  ${doc.secoes.filter(sc => sc.linhas.length).map(sc => `<h2>${esc(sc.t)}</h2><table>${sc.linhas.map(([a, b, f]) => `<tr${f ? ' class="f"' : ''}><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table>`).join('')}
  <footer>Gerado em ${esc(dataHora(agoraISO()))}</footer></body></html>`;
}
A.relEnviar = () => abrirSheet(() => `${cab('Enviar relatório', S.rel.aba === 'cadastro' ? 'Clientes cadastrados' : S.rel.dados ? periodoTxt(S.rel.dados) : '')}
  <div class="lista-c enviar-op">
    <button class="linha-c" data-a="relExportar" data-k="whats"><span class="op-ic whats">${svg('message')}</span><span class="meio"><b>WhatsApp</b><span>abre o WhatsApp com o relatório escrito</span></span>${svg('chevron', 'p')}</button>
    <button class="linha-c" data-a="relExportar" data-k="pdf"><span class="op-ic">${svg('file')}</span><span class="meio"><b>PDF ou imprimir</b><span>na janela, escolha "Salvar como PDF"</span></span>${svg('chevron', 'p')}</button>
    <button class="linha-c" data-a="relExportar" data-k="copiar"><span class="op-ic">${svg('copy')}</span><span class="meio"><b>Copiar o texto</b><span>para colar onde quiser</span></span>${svg('chevron', 'p')}</button>
  </div>`);
A.relExportar = async d => {
  if (document.querySelector('.sheet')) setTimeout(() => fecharSheet(), 0);
  const doc = docRel(); if (!doc) { toast('Espere o relatório carregar', true); return; }
  const t = textoDoc(doc);
  if (d.k === 'whats') { window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener'); return; }
  if (d.k === 'copiar') {
    try { await navigator.clipboard.writeText(t.replace(/\*/g, '')); toast('Relatório copiado: é só colar'); }
    catch { toast('Não foi possível copiar', true); }
    return;
  }
  const html = htmlDoc(doc), w = window.open('', '_blank');
  if (w) { w.document.write(html); w.document.close(); w.focus(); setTimeout(() => w.print(), 400); }
  else baixarArquivo(html.replace('</body>', '<script>onload = () => print()<\/script></body>'), `relatorio-${doc.titulo.toLowerCase().replace(/\W+/g, '-')}.html`, 'text/html');
  toast('Na janela de impressão, escolha "Salvar como PDF"');
};
C.relIni = (d, el) => { S.rel.ini = el.value; carregarRelatorio(); };
C.relFim = (d, el) => { S.rel.fim = el.value; carregarRelatorio(); };

// ============================================================
//  Tela: Cadastros
// ============================================================
VIEWS.cadastros = () => {
  const T = { produtos: 'Produtos', favoritos: 'Favoritos', clientes: 'Clientes', usuarios: 'Usuários', sistema: 'Sistema' };
  return `<div class="cabeca"><h2>Cadastros</h2></div>
    <div class="pilulas">${Object.entries(T).map(([k, n]) => `<button class="pilula-btn ${S.cadTab === k ? 'sel' : ''}" data-a="cadTab" data-k="${k}">${n}</button>`).join('')}</div>
    ${CAD[S.cadTab]()}`;
};
A.cadTab = async d => { S.cadTab = d.k; if (d.k === 'usuarios') S.usuarios = await db.listUsuarios(); render(); };
const CAD = {};

// durante o teste o cardápio e os cadastros reais não mudam (o que mudasse não seria desfeito)
function travadoNoTeste(oQue = 'o cardápio e os cadastros') {
  if (!S.sistema?.modo_teste) return false;
  toast(`Modo de teste ligado: desligue o teste para mudar ${oQue}`, true); return true;
}
// ----- favoritos -----
CAD.favoritos = () => {
  const lista = S.favoritos.map(f => ({ f, p: S.produtos.find(x => x.id === f.produto_id) }));
  return `<p class="muted" style="margin:0 2px 12px">Itens já montados que aparecem primeiro na Nova comanda. Um toque e já lança.</p>
    <button class="btn marca bloco" data-a="favNovo">${svg('plus', 'p')}Novo favorito</button>
    ${lista.length ? `<div class="lista-c" style="margin-top:14px">${lista.map(({ f, p }, i) => {
      const ok = p && p.ativo && favValido(f, p);
      return `<div class="linha-c fav-linha">
        <span class="mini">${p ? fotoProd(p) : svg('alert')}</span>
        <span class="meio"><b>${p ? esc(p.nome) : 'Produto apagado'}</b><span>${ok ? (favOpcoes(f, p).map(o => esc(o.nome)).join(' · ') || 'Sem opções') + ' · ' + brl(favPreco(f, p)) : 'O produto mudou. Apague e monte de novo.'}</span></span>
        <span class="fav-acoes">
          <button class="btn-topo so-icone" data-a="favMover" data-id="${f.id}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir">${svg('chevron', 'p sobe')}</button>
          <button class="btn-topo so-icone" data-a="favMover" data-id="${f.id}" data-d="1" ${i === lista.length - 1 ? 'disabled' : ''} aria-label="Descer">${svg('chevron', 'p desce')}</button>
          <button class="btn-topo so-icone perigo" data-a="favApagar" data-id="${f.id}" aria-label="Apagar favorito">${svg('trash', 'p')}</button></span></div>`;
    }).join('')}</div>` : `<div style="margin-top:14px">${vazio('star', 'Nenhum favorito ainda')}</div>`}`;
};
A.favNovo = () => travadoNoTeste() ? null : abrirSheet(() => `${cab('Novo favorito', 'Escolha o produto')}
  <div class="lista-c">${S.produtos.filter(p => p.ativo).map(p => `<button class="linha-c" data-a="favEscolher" data-id="${p.id}">
    <span class="mini">${fotoProd(p)}</span><span class="meio"><b>${esc(p.nome)}</b><span>${p.grupos?.length ? 'Escolher as opções' : 'Sem opções'}</span></span>
    <span class="fim">${brl(p.preco)}</span></button>`).join('')}</div>`);
A.favEscolher = async d => {
  if (travadoNoTeste()) return;
  const p = S.produtos.find(x => x.id === d.id); if (!p) return;
  if (!p.grupos?.length) {
    if (favExiste(p.id, [])) return toast('Esse já está nos favoritos');
    await novoFavorito(p.id, []); await fecharTodas(); render(); return toast('Favorito salvo');
  }
  const padrao = g => { if (g.tipo === 'retirar') return []; const i = /pimenta/i.test(g.nome) ? g.opcoes.findIndex(o => /^sem\b/i.test(o.nome)) : -1; return i >= 0 ? i : 0; };
  S.op = { p, alvo: null, esc: p.grupos.map(padrao), qtd: 1, obs: '', modo: 'fav' };
  abrirSheet(sheetOpcoes);
};
A.favMover = async (d, el) => {
  if (travadoNoTeste()) return;
  const l = [...S.favoritos], i = l.findIndex(f => f.id === d.id), j = i + +d.d;
  if (i < 0 || j < 0 || j >= l.length) return;
  el.disabled = true;
  [l[i], l[j]] = [l[j], l[i]];
  await Promise.all(l.map((f, k) => (f.ordem !== k + 1 ? db.update('favoritos', f.id, { ordem: k + 1 }) : null)));
  await carregar('favoritos'); render();
};
A.favApagar = async d => {
  if (travadoNoTeste()) return;
  if (!confirm('Apagar este favorito? O produto continua no cardápio.')) return;
  await db.remove('favoritos', d.id); await carregar('favoritos'); render(); toast('Favorito apagado');
};

// ----- produtos -----
CAD.produtos = () => {
  if (!S.produtos.length) return `<button class="btn marca bloco" data-a="editProd" style="margin-bottom:12px">${svg('plus', 'p')}Novo produto</button>
    ${vazio('utensils', 'Nenhum produto')}<button class="btn suave bloco" style="margin-top:12px" data-a="carregarCardapio">Cadastrar o cardápio da Deus Proverá</button>`;
  const grupos = {};
  S.produtos.forEach(p => (grupos[p.categoria || 'Outros'] = grupos[p.categoria || 'Outros'] || []).push(p));
  return `${blocoReajustes()}<div class="linha-btns"><button class="btn marca" data-a="editProd">${svg('plus', 'p')}Novo produto</button>
    <button class="btn suave" data-a="lotePrecos">${svg('tag', 'p')}Trocar preços</button></div>
  ${Object.keys(grupos).sort(ordemCat).map(n => `<h3 class="subtitulo">${esc(n)} <span class="conta">${grupos[n].length}</span></h3>
  <div class="lista-c">${grupos[n].map(p => `<button class="linha-c ${p.ativo ? '' : 'inativo'}" data-a="editProd" data-id="${p.id}">
    <span class="mini">${fotoProd(p)}</span>
    <span class="meio"><b>${esc(p.nome)}</b><span>${p.grupos?.length ? p.grupos.map(g => esc(g.nome)).join(', ') : 'Sem opções'}${p.ativo ? '' : ' · desativado'}</span></span>
    <span class="fim">${brl(p.preco)}${p.reajuste_em ? `<small>${brl(p.reajuste_preco)} em ${dataBR(p.reajuste_em).slice(0, 5)}</small>` : ''}</span></button>`).join('')}</div>`).join('')}`;
};
// reajustes agendados, por data, com "Aplicar agora"
function blocoReajustes() {
  const ag = S.produtos.filter(p => p.reajuste_em && p.reajuste_preco != null);
  if (!ag.length) return '';
  const datas = [...new Set(ag.map(p => String(p.reajuste_em).slice(0, 10)))].sort();
  return datas.map(dt => {
    const ps = ag.filter(p => String(p.reajuste_em).slice(0, 10) === dt);
    return `<div class="reajuste">
      <div class="reaj-cab">${svg('clock')}<div><b>Reajuste agendado</b><span>Os preços mudam sozinhos em ${dataBR(dt)}</span></div></div>
      <div class="reaj-lista">${ps.map(p => `<div><span>${esc(p.nome)}</span><span class="de">${brl(p.preco)}</span>${svg('chevron', 'p')}<b>${brl(p.reajuste_preco)}</b></div>`).join('')}</div>
      <div class="linha-btns">
        <button class="btn peq suave" data-a="reajCancelar" data-d="${dt}">Desmarcar</button>
        <button class="btn peq marca" style="flex:2" data-a="reajAplicar" data-d="${dt}">${svg('check', 'p')}Aplicar agora</button></div></div>`;
  }).join('') + '<div style="height:14px"></div>';
}
// ---------- troca de preço em lote: agora ou agendada para uma data ----------
const amanhaStr = () => hojeStr(maisDias(new Date(), 1));
A.lotePrecos = () => {
  if (travadoNoTeste('os preços')) return;
  S.lote = { quando: 'agora', data: amanhaStr(), precos: {} };
  abrirSheet(sheetLote, { dinamica: true });
};
// trocas válidas: [{ p, novo }] e erros de digitação
function trocasLote() {
  const trocas = [], erros = [];
  for (const [id, txt] of Object.entries(S.lote.precos)) {
    if (!String(txt).trim()) continue;
    const p = S.produtos.find(x => x.id === id); if (!p) continue;
    const v = r2(num(txt));
    if (!(v > 0) || v > 9999 || /-/.test(txt)) { erros.push(p.nome); continue; }
    if (v !== r2(+p.preco)) trocas.push({ p, novo: v });
  }
  return { trocas, erros };
}
function sheetLote() {
  const L = S.lote, grupos = {};
  [...S.produtos].sort((a, b) => (a.ordem || 0) - (b.ordem || 0)).forEach(p => (grupos[p.categoria || 'Outros'] = grupos[p.categoria || 'Outros'] || []).push(p));
  return `${cab('Trocar preços', 'Escreva o preço novo só nos produtos que mudam')}
    <div class="bloco-sheet" style="margin-top:0"><h4>Quando o preço novo vale?</h4>
      <div class="seg" style="display:flex"><button style="flex:1" class="${L.quando === 'agora' ? 'sel' : ''}" data-a="loteQuando" data-q="agora">Agora</button>
        <button style="flex:1" class="${L.quando === 'data' ? 'sel' : ''}" data-a="loteQuando" data-q="data">Numa data</button></div>
      ${L.quando === 'data' ? `<label class="campo" style="margin-top:10px"><span>A partir do dia</span><input class="input" type="date" min="${amanhaStr()}" value="${esc(L.data)}" data-c="loteData"></label>
        <p class="muted pequeno" style="margin:0">No dia marcado os preços mudam sozinhos. Até lá, continua o preço de hoje.</p>` : '<p class="muted pequeno" style="margin:8px 0 0">Comandas já lançadas não mudam de preço.</p>'}</div>
    ${Object.keys(grupos).sort(ordemCat).map(n => `<h4 class="subtitulo">${esc(n)}</h4><div class="lote-lista">${grupos[n].map(p => `<label class="lote-linha ${p.ativo ? '' : 'inativo'}">
      <span class="meio"><b>${esc(p.nome)}</b><span>hoje ${brl(p.preco)}${p.reajuste_em ? ` · agendado ${brl(p.reajuste_preco)} em ${dataBR(p.reajuste_em).slice(0, 5)}` : ''}</span></span>
      <span class="campo-rs"><span aria-hidden="true">R$</span><input class="input" inputmode="decimal" placeholder="${fmtNum(p.preco)}" value="${esc(L.precos[p.id] || '')}" data-i="lotePreco" data-id="${p.id}" aria-label="Preço novo de ${esc(p.nome)}"></span></label>`).join('')}</div>`).join('')}
    <div class="rodape-sheet"><button class="btn marca gg bloco" data-a="loteSalvar" id="lote-salvar">${textoBotaoLote()}</button></div>`;
}
const textoBotaoLote = () => { const n = trocasLote().trocas.length; return n ? `${svg('check')}${S.lote.quando === 'data' ? 'Agendar' : 'Trocar'} ${plural(n, 'preço', 'preços')}` : 'Escreva um preço novo'; };
I.lotePreco = (d, el) => { S.lote.precos[d.id] = el.value; const b = document.getElementById('lote-salvar'); if (b) b.innerHTML = textoBotaoLote(); };
A.loteQuando = d => { S.lote.quando = d.q; repintarDinamicas(); };
C.loteData = (d, el) => { S.lote.data = el.value; };
A.loteSalvar = async (d, el) => {
  if (travadoNoTeste('os preços')) return;
  const L = S.lote, { trocas, erros } = trocasLote();
  if (erros.length) { toast(`Preço inválido em: ${erros.join(', ')}`, true); return; }
  if (!trocas.length) { toast('Escreva o preço novo em pelo menos um produto', true); return; }
  const agendar = L.quando === 'data';
  if (agendar && !(L.data && L.data > hojeStr())) { toast('Escolha uma data a partir de amanhã (ou use "Agora")', true); return; }
  const lista = trocas.map(({ p, novo }) => `${p.nome}: ${brl(p.preco)} → ${brl(novo)}`).join('\n');
  const jaAg = trocas.filter(({ p }) => p.reajuste_em);
  const aviso = agendar
    ? (jaAg.length ? `\n\nAtenção: ${jaAg.map(({ p }) => `${p.nome} (já tinha ${brl(p.reajuste_preco)} em ${dataBR(p.reajuste_em)})`).join(', ')}. O agendamento antigo será trocado por este.` : '')
    : (jaAg.length ? `\n\n${jaAg.map(({ p }) => p.nome).join(', ')} também ${jaAg.length > 1 ? 'têm' : 'tem'} reajuste agendado, que continua marcado.` : '');
  if (!confirm(`${agendar ? `Agendar para ${dataBR(L.data)}` : 'Trocar agora'} ${plural(trocas.length, 'preço', 'preços')}?\n\n${lista}${aviso}`)) return;
  el.disabled = true;
  try {
    for (const { p, novo } of trocas) {
      await db.update('produtos', p.id, agendar ? { reajuste_preco: novo, reajuste_em: L.data } : { preco: novo });
    }
  } catch (e) { el.disabled = false; toast(e.message, true); await carregar('produtos'); return; }
  await carregar('produtos'); S.lote = null; fecharSheet(); render();
  toast(agendar ? `${plural(trocas.length, 'preço agendado', 'preços agendados')} para ${dataBR(L.data)}` : `${plural(trocas.length, 'preço trocado', 'preços trocados')}`);
};
const reajDoDia = dt => S.produtos.filter(p => p.reajuste_em && String(p.reajuste_em).slice(0, 10) === dt);
A.reajAplicar = async (d, el) => {
  if (travadoNoTeste()) return;
  const ps = reajDoDia(d.d); if (!ps.length) return;
  if (!confirm(`Adiantar o reajuste de ${dataBR(d.d)}?\n\n${ps.map(p => `${p.nome}: ${brl(p.preco)} → ${brl(p.reajuste_preco)}`).join('\n')}\n\nOs preços novos passam a valer agora. Comandas já lançadas não mudam.`)) return;
  el.disabled = true;
  for (const p of ps) await db.update('produtos', p.id, { preco: +p.reajuste_preco, reajuste_preco: null, reajuste_em: null });
  await carregar('produtos'); render(); toast('Preços novos valendo');
};
A.reajCancelar = async d => {
  if (travadoNoTeste()) return;
  const ps = reajDoDia(d.d); if (!ps.length) return;
  if (!confirm(`Desmarcar o reajuste de ${dataBR(d.d)}? Os preços continuam como estão.`)) return;
  for (const p of ps) await db.update('produtos', p.id, { reajuste_preco: null, reajuste_em: null });
  await carregar('produtos'); render(); toast('Reajuste desmarcado');
};
A.editProd = d => {
  const p = d.id ? clone(S.produtos.find(x => x.id === d.id)) :
    { nome: '', preco: '', emoji: '', imagem_url: null, grupos: [], ativo: true, categoria: S.cat || '', ordem: S.produtos.reduce((m, x) => Math.max(m, x.ordem || 0), 0) + 1 };
  p.preco = p.preco === '' ? '' : fmtNum(p.preco);
  p.reajuste_preco = p.reajuste_preco != null && p.reajuste_preco !== '' ? fmtNum(p.reajuste_preco) : '';
  p.reajuste_em = p.reajuste_em ? String(p.reajuste_em).slice(0, 10) : '';
  p.categoria = p.categoria || '';
  p.grupos.forEach(g => { g.tipo = g.tipo || 'escolha'; g.opcoes.forEach(o => (o.extra = o.extra ? fmtNum(o.extra) : '')); });
  S.pe = p;
  abrirSheet(sheetProduto);
};
function sheetProduto() {
  const p = S.pe;
  return `${cab(p.id ? 'Editar produto' : 'Novo produto')}
    <div class="foto-ed"><div class="prev">${fotoProd(p)}</div>
      <div class="linha-btns" style="flex:1">
        <label class="btn suave">${svg('camera', 'p')}${p.imagem_url ? 'Trocar foto' : 'Pôr foto'}<input type="file" accept="image/*" data-c="peFoto" hidden></label>
        ${p.imagem_url ? '<button class="btn perigo" data-a="peSemFoto">Tirar</button>' : ''}</div></div>
    <label class="campo"><span>Nome</span><input class="input" data-i="pe" data-k="nome" value="${esc(p.nome)}" placeholder="ex.: Acarajé"></label>
    <label class="campo"><span>Grupo (ex.: Pastel, Refrigerantes)</span>
      <input class="input" data-i="pe" data-k="categoria" value="${esc(p.categoria)}" list="lista-cats" placeholder="Escolha ou digite">
      <datalist id="lista-cats">${[...new Set([...ORDEM_CAT, ...S.produtos.map(x => x.categoria).filter(Boolean)])].map(c => `<option value="${esc(c)}">`).join('')}</datalist></label>
    <div class="grade-2">
      <label class="campo"><span>Preço (R$)</span><input class="input" data-i="pe" data-k="preco" inputmode="decimal" value="${esc(p.preco)}" placeholder="0,00"></label>
      <label class="campo"><span>Ordem</span><input class="input" data-i="pe" data-k="ordem" inputmode="numeric" value="${esc(p.ordem)}"></label>
    </div>
    <div class="bloco-sheet"><h4>Reajuste agendado <small>opcional</small></h4>
      <div class="grade-2">
        <label class="campo"><span>Preço novo (R$)</span><input class="input" data-i="pe" data-k="reajuste_preco" inputmode="decimal" value="${esc(p.reajuste_preco)}" placeholder="0,00"></label>
        <label class="campo"><span>A partir de</span><input class="input" type="date" data-i="pe" data-k="reajuste_em" value="${esc(p.reajuste_em)}"></label>
      </div></div>
    <div class="bloco-sheet"><h4>Opções e ingredientes</h4>
      ${p.grupos.map((g, gi) => `<div class="grupo-ed">
        <div class="op-ed" style="margin-top:0"><input class="input" data-i="peG" data-g="${gi}" value="${esc(g.nome)}" placeholder="Nome (ex.: Pimenta, Ingredientes)" style="font-weight:700">
          <button class="lixo" data-a="peDelG" data-g="${gi}" aria-label="Remover grupo">${svg('trash')}</button></div>
        <div class="seg" style="margin-top:8px;display:flex">
          <button style="flex:1" class="${g.tipo !== 'retirar' ? 'sel' : ''}" data-a="peTipo" data-g="${gi}" data-t="escolha">Escolher 1</button>
          <button style="flex:1" class="${g.tipo === 'retirar' ? 'sel' : ''}" data-a="peTipo" data-g="${gi}" data-t="retirar">Pode tirar</button></div>
        ${g.opcoes.map((o, oi) => `<div class="op-ed">
          <input class="input" data-i="peO" data-g="${gi}" data-o="${oi}" data-k="nome" value="${esc(o.nome)}" placeholder="${g.tipo === 'retirar' ? 'Ingrediente (ex.: Vatapá)' : 'Opção (ex.: Grande)'}">
          ${g.tipo === 'retirar' ? '' : `<input class="input extra" data-i="peO" data-g="${gi}" data-o="${oi}" data-k="extra" value="${esc(o.extra)}" inputmode="decimal" placeholder="+ R$ 0">`}
          <button class="lixo" data-a="peDelO" data-g="${gi}" data-o="${oi}" aria-label="Remover">${svg('x')}</button></div>`).join('')}
        <button class="btn peq suave" style="margin-top:8px" data-a="peAddO" data-g="${gi}">${svg('plus', 'p')}${g.tipo === 'retirar' ? 'Ingrediente' : 'Opção'}</button>
      </div>`).join('')}
      <button class="btn suave bloco" data-a="peAddG">${svg('plus', 'p')}Grupo de opções</button>
      <p class="muted pequeno"><b>Escolher 1:</b> o cliente escolhe uma (pimenta, tamanho). O valor extra soma no preço.<br>
        <b>Pode tirar:</b> já vem no produto e o cliente pode pedir sem (sem vatapá).</p></div>
    <label class="check"><input type="checkbox" data-c="peAtivo" ${p.ativo ? 'checked' : ''}> Aparece para vender</label>
    <div class="rodape-sheet"><div class="linha-btns">
      ${p.id ? '<button class="btn perigo" data-a="peExcluir">Excluir</button>' : ''}
      <button class="btn marca" data-a="peSalvar" style="flex:2">Salvar</button></div></div>`;
}
I.pe = (d, el) => { S.pe[d.k] = el.value; };
I.peG = (d, el) => { S.pe.grupos[+d.g].nome = el.value; };
I.peO = (d, el) => { S.pe.grupos[+d.g].opcoes[+d.o][d.k] = el.value; };
C.peAtivo = (d, el) => { S.pe.ativo = el.checked; };
A.peAddG = () => { S.pe.grupos.push({ nome: '', tipo: 'escolha', opcoes: [{ nome: '', extra: '' }, { nome: '', extra: '' }] }); repintarTopo(); };
A.peTipo = d => { S.pe.grupos[+d.g].tipo = d.t; repintarTopo(); };
A.peDelG = d => { S.pe.grupos.splice(+d.g, 1); repintarTopo(); };
A.peAddO = d => { S.pe.grupos[+d.g].opcoes.push({ nome: '', extra: '' }); repintarTopo(); };
A.peDelO = d => { S.pe.grupos[+d.g].opcoes.splice(+d.o, 1); repintarTopo(); };
A.peSemFoto = () => { S.pe.imagem_url = null; repintarTopo(); };
C.peFoto = async (d, el) => {
  const f = el.files[0]; if (!f) return;
  toast('Enviando foto…');
  const blob = await reduzirImagem(f, 480);
  S.pe.imagem_url = await db.uploadImagem(blob);
  repintarTopo(); toast('Foto carregada');
};
function reduzirImagem(file, max) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => (b ? res(b) : rej(new Error('Imagem inválida'))), 'image/jpeg', 0.82);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => rej(new Error('Não foi possível ler a imagem'));
    img.src = URL.createObjectURL(file);
  });
}
A.peSalvar = async (d, el) => {
  if (travadoNoTeste()) return;
  const p = S.pe;
  if (!p.nome.trim()) { toast('Informe o nome do produto', true); return; }
  if (p.preco === '' || num(p.preco) < 0) { toast('Informe o preço', true); return; }
  const grupos = p.grupos.map(g => ({ nome: g.nome.trim(), tipo: g.tipo || 'escolha',
    opcoes: g.opcoes.filter(o => o.nome.trim()).map(o => ({ nome: o.nome.trim(), extra: g.tipo === 'retirar' ? 0 : r2(num(o.extra)) })) }))
    .filter(g => g.opcoes.length);
  if (grupos.some(g => !g.nome)) { toast('Dê um nome para cada grupo de opções', true); return; }
  const temRP = String(p.reajuste_preco || '').trim() !== '', temRD = !!p.reajuste_em;
  if (temRP !== temRD) { toast(temRP ? 'Escolha a data do reajuste' : 'Informe o preço novo do reajuste', true); return; }
  const row = { nome: p.nome.trim(), categoria: (p.categoria || '').trim(), preco: r2(num(p.preco)), emoji: p.emoji || '', imagem_url: p.imagem_url, grupos, ativo: p.ativo, ordem: parseInt(p.ordem) || 0,
    reajuste_preco: temRP ? r2(num(p.reajuste_preco)) : null, reajuste_em: temRD ? p.reajuste_em : null };
  el.disabled = true;
  if (p.id) await db.update('produtos', p.id, row); else await db.insert('produtos', row);
  await carregar('produtos'); fecharSheet(); render(); toast('Produto salvo');
};
A.peExcluir = async () => {
  if (travadoNoTeste()) return;
  if (!confirm(`Excluir o produto "${S.pe.nome}"? Comandas antigas não mudam.`)) return;
  await db.remove('produtos', S.pe.id); await carregar('produtos'); fecharSheet(); render(); toast('Produto excluído');
};

// ----- clientes -----
CAD.clientes = () => `<button class="btn marca bloco" data-a="editCli" style="margin-bottom:12px">${svg('plus', 'p')}Novo cliente</button>
  <input class="input" placeholder="Buscar cliente" value="${esc(S.buscaCli)}" data-i="buscaCli" style="margin-bottom:12px">
  <div id="lista-cli">${listaClientes()}</div>`;
function listaClientes() {
  const t = S.buscaCli.trim().toLowerCase();
  const l = S.clientes.filter(c => !t || c.nome.toLowerCase().includes(t));
  return l.length ? `<div class="lista-c">${l.map(c => `<button class="linha-c" data-a="editCli" data-id="${c.id}"><span class="mini">${svg('user')}</span>
    <span class="meio"><b>${esc(c.nome)}</b><span>${[c.obs, c.taxa_entrega != null ? 'entrega ' + (+c.taxa_entrega ? brl(+c.taxa_entrega) : 'grátis') : ''].filter(Boolean).map(esc).join(' · ')}</span></span>${svg('chevron', 'p')}</button>`).join('')}</div>`
    : vazio('user', 'Nenhum cliente');
}
I.buscaCli = (d, el) => { S.buscaCli = el.value; $('#lista-cli').innerHTML = listaClientes(); };
A.editCli = d => {
  const c = d.id ? S.clientes.find(x => x.id === d.id) : { nome: '', obs: '' };
  abrirSheet(() => `${cab(c.id ? 'Editar cliente' : 'Novo cliente')}
    <form data-f="salvarCli" data-id="${c.id || ''}">
      <label class="campo"><span>Nome</span><input class="input" name="nome" value="${esc(c.nome)}" required autocapitalize="words"></label>
      <label class="campo"><span>Observação (opcional)</span><input class="input" name="obs" value="${esc(c.obs || '')}"></label>
      <label class="campo"><span>Taxa de entrega no delivery (de R$ 0 a R$ ${TAXA_MAX}; em branco fica grátis)</span>
        <div class="campo-rs"><span aria-hidden="true">R$</span><input class="input" name="taxa" value="${c.taxa_entrega != null ? esc(taxaTxt(+c.taxa_entrega)) : ''}" inputmode="decimal" placeholder="0,00 (grátis)"></div></label>
      <div class="linha-btns">${c.id ? `<button type="button" class="btn perigo" data-a="excluirCli" data-id="${c.id}">Excluir</button>` : ''}
        <button class="btn marca" type="submit" style="flex:2">Salvar</button></div></form>`);
};
F.salvarCli = async f => {
  const row = { nome: f.nome.value.trim(), obs: f.obs.value.trim() };
  if (!row.nome) return;
  const tt = f.taxa.value.trim();
  // em branco = entrega grátis (R$ 0)
  if (tt) { const t = lerTaxa(tt); if (t === null) { toast(`A taxa de entrega vai de R$ 0 a R$ ${TAXA_MAX}`, true); f.taxa.focus(); return; } row.taxa_entrega = t; }
  else row.taxa_entrega = 0;
  if (f.dataset.id && !S.clientes.find(x => x.id === f.dataset.id)?.teste && travadoNoTeste('um cliente de verdade')) return;
  if (f.dataset.id) await db.update('clientes', f.dataset.id, row); else await db.insert('clientes', row);
  await carregar('clientes'); fecharSheet(); render(); toast('Cliente salvo');
};
A.excluirCli = async d => {
  if (!S.clientes.find(x => x.id === d.id)?.teste && travadoNoTeste('um cliente de verdade')) return;
  if (!confirm('Excluir este cliente? As comandas dele continuam com o nome.')) return;
  await db.remove('clientes', d.id); await carregar('clientes'); fecharSheet(); render(); toast('Cliente excluído');
};

// ----- usuários -----
const ICONE_PAPEL = { admin: 'shield', caixa: 'wallet', garcom: 'user', cozinha: 'chef' };
CAD.usuarios = () => `<button class="btn marca bloco" data-a="novoUsu" style="margin-bottom:12px">${svg('plus', 'p')}Novo usuário</button>
  <div class="lista-c">${S.usuarios.map(u => `<button class="linha-c ${u.ativo && u.papel ? '' : 'inativo'}" data-a="editUsu" data-id="${u.id}">
    <span class="mini">${svg(ICONE_PAPEL[u.papel] || 'info')}</span>
    <span class="meio"><b>${esc(u.nome || u.username)}</b><span>@${esc(u.username)} · ${PAPEIS[u.papel] || 'Sem perfil'}${u.ativo ? '' : ' · desativado'}</span></span>${svg('chevron', 'p')}</button>`).join('')}</div>`;
const selPapel = (v, dis = '') => `<select class="input" name="papel" ${dis}>${Object.entries(PAPEIS).filter(([k]) => k !== 'caixa' || v === 'caixa').map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
A.novoUsu = () => abrirSheet(() => `${cab('Novo usuário')}
  <form data-f="novoUsu">
    <label class="campo"><span>Nome</span><input class="input" name="nome" required autocapitalize="words"></label>
    <label class="campo"><span>Usuário (para entrar)</span><input class="input" name="u" required autocapitalize="none" autocorrect="off" placeholder="ex.: maria"></label>
    <label class="campo"><span>Senha (mínimo 6)</span><input class="input" name="s" type="text" minlength="6" required autocomplete="off"></label>
    <label class="campo"><span>Perfil</span>${selPapel('garcom')}</label>
    <p class="muted pequeno">Administrador: tudo. Caixa: caixa, comandas e cozinha. Garçom: faz pedidos e entrega. Cozinha: só a fila.</p>
    <button class="btn marca gg bloco" type="submit">Criar usuário</button></form>`);
F.novoUsu = async f => {
  const btn = f.querySelector('[type=submit]'); btn.disabled = true;
  try {
    await db.criarUsuario({ nome: f.nome.value.trim(), username: f.u.value, senha: f.s.value, papel: f.papel.value });
    S.usuarios = await db.listUsuarios(); fecharSheet(); render(); toast(`Usuário @${normUser(f.u.value)} criado`);
  } catch (e) { btn.disabled = false; throw e; }
};
A.editUsu = d => {
  const u = S.usuarios.find(x => x.id === d.id), eu = u.id === S.me.id;
  abrirSheet(() => `${cab('Editar usuário', '@' + esc(u.username))}
    <form data-f="editUsu" data-id="${u.id}">
      <label class="campo"><span>Nome</span><input class="input" name="nome" value="${esc(u.nome)}" required></label>
      <label class="campo"><span>Perfil</span>${selPapel(u.papel, eu ? 'disabled' : '')}</label>
      <label class="check"><input type="checkbox" name="ativo" ${u.ativo ? 'checked' : ''} ${eu ? 'disabled' : ''}> Pode entrar no sistema</label>
      <label class="campo" style="margin-top:8px"><span>Nova senha (deixe vazio para manter)</span><input class="input" name="s" type="text" autocomplete="off" minlength="6"></label>
      ${eu ? '<p class="muted pequeno">Você não pode mudar o próprio perfil nem se desativar.</p>' : ''}
      <button class="btn marca gg bloco" type="submit">Salvar</button></form>`);
};
F.editUsu = async f => {
  const id = f.dataset.id, eu = id === S.me.id;
  const patch = { nome: f.nome.value.trim() };
  if (!eu) Object.assign(patch, { papel: f.papel.value, ativo: f.ativo.checked });
  await db.atualizarUsuario(id, patch);
  if (f.s.value) await db.definirSenha(id, f.s.value);
  if (eu) S.me.nome = patch.nome;
  S.usuarios = await db.listUsuarios(); fecharSheet(); render(); toast('Usuário salvo');
};

// ----- sistema -----
CAD.sistema = () => `<div class="cartao">
    <div class="total-linha"><span>Modo</span><b>${{ demo: 'Demonstração', rede: 'Rede interna', nuvem: 'Nuvem (Supabase)' }[db.modo]}</b></div>
    <div class="total-linha"><span>Produtos</span><b>${S.produtos.length}</b></div>
    <div class="total-linha"><span>Clientes</span><b>${S.clientes.length}</b></div>
  </div>
  <h3 class="subtitulo">Cardápio</h3>
  <div class="cartao pad">
    <p class="muted" style="margin-top:0">Cadastra os ${cardapioInicial().length} produtos do cardápio da Deus Proverá, com grupos, fotos e opções. Produto com o mesmo nome não é repetido.</p>
    <button class="btn suave bloco" data-a="carregarCardapio">Cadastrar o cardápio</button>
  </div>
  <h3 class="subtitulo" id="modo-teste">Modo de teste</h3>
  ${cartaoModoTeste()}`;
function cartaoModoTeste() {
  const t = S.sistema?.modo_teste, adm = S.me.papel === 'admin';
  return `<div class="cartao pad modo-teste ${t ? 'ligado' : ''}">
    ${t ? `<p style="margin-top:0"><b>Ligado</b> desde ${dataHora(S.sistema.teste_desde)}${S.sistema.teste_por ? ` por ${esc(S.sistema.teste_por)}` : ''}.</p>
      <p class="muted" style="margin-top:0">Todos os aparelhos estão no teste: lance, cobre, abra e feche caixa à vontade. As vendas de verdade estão guardadas e não aparecem enquanto isso.</p>
      ${adm ? `<form class="lote-teste" data-f="loteTeste">
        <b>Lançar várias comandas de uma vez</b>
        <p class="muted pequeno">Usa os clientes cadastrados e sorteia produtos, opções e quantidades. As comandas vão para a cozinha como se fossem de verdade.</p>
        <div class="lote-campos">
          <label class="campo"><span>Quantas</span><input class="input" name="qtd" type="number" inputmode="numeric" min="1" max="30" value="10" required></label>
          <label class="campo"><span>De que tipo</span><select class="input" name="tipo">
            <option value="misto">Misturado</option>
            <option value="local">Só balcão</option>
            <option value="delivery">Só delivery</option></select></label>
        </div>
        <button class="btn sol bloco" type="submit">${svg('receipt', 'p')}Lançar comandas de teste</button>
      </form>
      <button class="btn marca gg bloco" data-a="desligarTeste">${svg('undo', 'p')}Desligar e apagar o teste</button>
        <p class="muted pequeno" style="margin-bottom:0">Apaga só o que foi feito no teste (comandas, caixas e clientes novos). As vendas de verdade não são tocadas.</p>` : '<p class="muted pequeno">Só o Administrador desliga o teste.</p>'}`
    : `<p class="muted" style="margin-top:0">Liga um ambiente de teste em <b>todos os aparelhos</b>: dá para lançar comandas, mandar para a cozinha, receber e fechar caixa como se fosse de verdade. Ao desligar, <b>tudo que foi feito no teste é apagado</b> e as vendas reais voltam a aparecer, intactas.</p>
      <p class="muted pequeno">Use só com a lanchonete fechada: enquanto o teste estiver ligado, nenhuma venda de verdade deve ser lançada. O cardápio e os clientes de verdade não podem ser mudados durante o teste.</p>
      ${adm ? `<button class="btn sol gg bloco" data-a="ligarTeste">${svg('flask', 'p')}Ligar modo de teste</button>` : '<p class="muted pequeno" style="margin-bottom:0">Só o Administrador liga o teste.</p>'}`}
  </div>`;
}
A.verModoTeste = () => { S.view = 'cadastros'; S.cadTab = 'sistema'; render(); document.getElementById('modo-teste')?.scrollIntoView({ block: 'start' }); };
A.ligarTeste = async (d, el) => {
  if (!confirm('Ligar o modo de teste em TODOS os aparelhos?\n\nO que for lançado a partir de agora é só teste. Ao desligar, tudo do teste é apagado.\n\nUse só com a lanchonete fechada.')) return;
  el.disabled = true;
  try { await db.modoTeste(true, S.me.nome || S.me.username); }
  catch (e) { el.disabled = false; toast(e.message, true); return; }
  S.conhecidos = null; S.cmdConhecidas = null; S.sel.clear(); S.cxBusca = null; S.carrinho = novoCarrinho();
  await carregar('*'); render(); toast('Modo de teste ligado em todos os aparelhos');
};
// Modo de teste: lança várias comandas variadas de uma vez (clientes cadastrados, produtos e opções sorteados)
const sorteio = l => l[Math.floor(Math.random() * l.length)];
function itensSorteados() {
  const prods = S.produtos.filter(p => p.ativo), itens = [];
  const n = Math.min(prods.length, sorteio([1, 1, 2, 2, 2, 3, 3, 4]));
  for (const p of [...prods].sort(() => Math.random() - .5).slice(0, n)) {
    const esc = (p.grupos || []).map(g => g.tipo === 'retirar'
      ? (Math.random() < .25 && g.opcoes.length ? [Math.floor(Math.random() * g.opcoes.length)] : [])
      : Math.floor(Math.random() * g.opcoes.length));
    const ops = p.grupos?.length ? opcoesEscolhidas({ p, esc }) : [];
    itens.push(novoItem(p, ops, sorteio([1, 1, 1, 1, 2, 2, 3]), Math.random() < .12 ? sorteio(['Caprichar', 'Bem passado', 'Para viagem']) : ''));
  }
  return itens;
}
F.loteTeste = async (f, ev, el) => {
  const btn = f.querySelector('[type=submit]');
  const qtd = Math.round(num(f.qtd.value)), tipo = f.tipo.value;
  if (!(qtd >= 1 && qtd <= 30)) { toast('Escolha de 1 a 30 comandas', true); f.qtd.focus(); return; }
  if (!S.produtos.some(p => p.ativo)) { toast('Não há produtos no cardápio', true); return; }
  const clientes = S.clientes.filter(c => (c.nome || '').trim().length >= 2);
  if (!clientes.length) { toast('Cadastre pelo menos um cliente antes', true); return; }
  btn.disabled = true;
  let feitas = 0, erro = '';
  try {
    for (let i = 0; i < qtd; i++) {
      // confere antes de CADA comanda: se o teste foi desligado, para na hora (nada cai nas vendas reais)
      const sis = await db.sistema();
      if (!sis?.modo_teste) { erro = 'O modo de teste foi desligado. Parei de lançar.'; break; }
      const c = sorteio(clientes);
      const deliv = tipo === 'delivery' || (tipo === 'misto' && Math.random() < .45);
      const itens = itensSorteados();
      const sub = r2(itens.reduce((s, it) => s + it.preco * it.qtd, 0));
      const taxa = deliv ? (taxaDoCliente(c) ?? 0) : 0;
      const p = await db.insert('pedidos', {
        cliente_id: c.id, cliente_nome: c.nome.trim(), mesa: !deliv && Math.random() < .4 ? String(1 + Math.floor(Math.random() * 8)) : '',
        obs: '', tipo: deliv ? 'delivery' : 'local', endereco: '', entrega: deliv ? 'aguardando' : null,
        taxa_entrega: taxa, itens, status: 'novo', criado_por: S.me.nome || S.me.username, subtotal: r2(sub + taxa), total: r2(sub + taxa),
      });
      criadasAqui.add(p.id);
      feitas++;
      btn.textContent = `Lançando… ${feitas} de ${qtd}`;
    }
  } catch (e) { erro = e.message; }
  await carregar('pedidos'); render();
  if (erro) toast(`${plural(feitas, 'comanda lançada', 'comandas lançadas')}. ${erro}`, true);
  else toast(`${plural(feitas, 'comanda de teste lançada', 'comandas de teste lançadas')}`);
};
A.desligarTeste = async (d, el) => {
  if (!confirm('Desligar o modo de teste?\n\nTudo que foi feito no teste (comandas, caixas e clientes novos) será apagado. As vendas de verdade voltam a aparecer, sem nenhuma mudança.')) return;
  el.disabled = true;
  let r;
  try { r = await db.modoTeste(false); }
  catch (e) { el.disabled = false; toast(e.message, true); return; }
  S.conhecidos = null; S.cmdConhecidas = null; S.sel.clear(); S.cxBusca = null; S.carrinho = novoCarrinho();
  await carregar('*'); render();
  toast(`Teste desligado e apagado: ${plural(r?.comandas || 0, 'comanda', 'comandas')}, ${plural(r?.caixas || 0, 'caixa', 'caixas')}, ${plural(r?.clientes || 0, 'cliente', 'clientes')}`);
};

// ============================================================
//  Início
// ============================================================
(async function iniciar() {
  history.replaceState({ sh: 0 }, '');
  if (!localStorage.getItem(TEMA_KEY)) {
    matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', e => {
      if (!localStorage.getItem(TEMA_KEY)) { aplicarTema(e.matches ? 'escuro' : 'claro'); render(); }
    });
  }
  try {
    S.me = await db.sessao();
    if (S.me) await entrar();
    else {
      if (db.modo === 'nuvem') S.semAdmin = !(await db.existeAdmin());
      render();
    }
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="entrada"><div class="painel-entrada">${vazio('alert', 'Não foi possível iniciar', `<p>${esc(e.message)}</p><button class="btn marca" data-a="recarregar">Tentar de novo</button>`)}</div></div>`;
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => { });
  }
})();
