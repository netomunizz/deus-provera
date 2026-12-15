// ============================================================
//  Camada de dados. Três modos, escolhidos sozinhos:
//   - nuvem: Supabase (quando js/config.js tem a URL e a chave)
//   - rede:  servidor da rede interna (node servidor.js)
//   - demo:  só neste aparelho (localStorage)
//  As telas só falam com o objeto `db` exportado aqui.
// ============================================================
import { CONFIG } from './config.js';
import { criarStore, dadosIniciais, uid, normUser, hojeStr } from './store.js';
import { cardapio } from './cardapio.js';

export { uid, normUser, hojeStr };
export const cardapioInicial = () => cardapio(uid);

// ------------------------------------------------------------
//  Demonstração (localStorage, só neste aparelho)
// ------------------------------------------------------------
function criarDemo() {
  const KEY = 'deusprovera_demo_v2', SESS = 'deusprovera_demo_sessao';
  const listeners = new Set();
  let D;
  try { D = JSON.parse(localStorage.getItem(KEY)); } catch { D = null; }
  if (!D) { D = dadosIniciais(); localStorage.setItem(KEY, JSON.stringify(D)); }
  const store = criarStore(D, t => {
    localStorage.setItem(KEY, JSON.stringify(D));
    listeners.forEach(cb => cb(t));
  });
  window.addEventListener('storage', e => {
    if (e.key !== KEY || !e.newValue) return;
    const novo = JSON.parse(e.newValue);
    Object.keys(novo).forEach(k => (D[k] = novo[k]));
    listeners.forEach(cb => cb('*'));
  });
  return {
    modo: 'demo',
    ...wrapSync(store),
    async sessao() { return store.perfil(localStorage.getItem(SESS)); },
    async login(u, s) { const p = store.login(u, s); localStorage.setItem(SESS, p.id); return p; },
    async logout() { localStorage.removeItem(SESS); },
    async existeAdmin() { return true; },
    async uploadImagem(blob) {
      return await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
    },
    onChange(cb) { listeners.add(cb); },
  };
}
function wrapSync(store) {
  const o = {};
  for (const k of Object.keys(store)) if (!['login', 'perfil'].includes(k)) o[k] = async (...a) => store[k](...a);
  return o;
}

// ------------------------------------------------------------
//  Rede interna (servidor.js no computador da lanchonete)
// ------------------------------------------------------------
function criarRede() {
  const TOKEN = 'deusprovera_rede_token';
  const listeners = new Set();
  async function chamar(fn, ...args) {
    let r;
    try {
      r = await fetch('api/chamar', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ fn, args, token: localStorage.getItem(TOKEN) }),
      });
    } catch { throw new Error('Sem conexão com o computador da lanchonete. Confira o Wi-Fi.'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.erro || 'Erro no servidor');
    return j.r;
  }
  const metodos = ['listUsuarios', 'criarUsuario', 'atualizarUsuario', 'definirSenha', 'list', 'pedidosRecentes',
    'pedidosPagosPeriodo', 'pedidosCanceladosPeriodo', 'pedidosDoCaixa', 'caixasPeriodo', 'insert', 'update', 'remove', 'removeOnde', 'removeTudo', 'pedido',
    'sistema', 'modoTeste'];
  const o = Object.fromEntries(metodos.map(m => [m, (...a) => chamar(m, ...a)]));
  let es = null;
  function escutar() {
    if (es) return;
    es = new EventSource('api/eventos?t=' + encodeURIComponent(localStorage.getItem(TOKEN) || ''));
    let caiu = false;
    es.onmessage = e => listeners.forEach(cb => cb(e.data));
    es.onerror = () => { caiu = true; };
    es.onopen = () => { if (caiu) { caiu = false; listeners.forEach(cb => cb('*')); } };
  }
  return {
    modo: 'rede', ...o,
    async sessao() {
      if (!localStorage.getItem(TOKEN)) return null;
      const p = await chamar('sessao'); if (p) escutar(); return p;
    },
    async login(u, s) {
      const { token, perfil } = await chamar('login', u, s);
      localStorage.setItem(TOKEN, token); if (es) { es.close(); es = null; } escutar(); return perfil;
    },
    async logout() {
      await chamar('logout').catch(() => { });
      localStorage.removeItem(TOKEN);
      if (es) { es.close(); es = null; }
    },
    async existeAdmin() { return true; },
    async uploadImagem(blob) {
      const r = await fetch('api/imagem', { method: 'POST', body: blob, headers: { 'x-token': localStorage.getItem(TOKEN) || '' } });
      const j = await r.json(); if (!r.ok) throw new Error(j.erro || 'Erro ao enviar foto');
      return j.url;
    },
    onChange(cb) { listeners.add(cb); },
  };
}

// ------------------------------------------------------------
//  Nuvem (Supabase)
// ------------------------------------------------------------
// Biblioteca do Supabase guardada no próprio projeto (versão fixa, conferida pelo
// registro oficial do npm). Nada de código vindo de site de terceiros na hora de abrir.
const SUPABASE_JS = 'js/vendor/supabase-2.120.0.js';
function carregarSupabase() {
  if (globalThis.supabase?.createClient) return Promise.resolve(globalThis.supabase);
  return new Promise((ok, falha) => {
    const s = document.createElement('script');
    s.src = SUPABASE_JS;
    s.onload = () => globalThis.supabase?.createClient ? ok(globalThis.supabase) : falha(new Error('Não foi possível carregar o sistema'));
    s.onerror = () => falha(new Error('Sem internet para carregar o sistema'));
    document.head.append(s);
  });
}
async function criarNuvem() {
  const { createClient } = await carregarSupabase();
  const sb = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true },
  });
  const email = u => `${normUser(u)}@${CONFIG.EMAIL_DOMAIN}`;
  const ok = ({ data, error }) => {
    if (error) throw new Error(traduzErro(error.message));
    return data;
  };
  const listeners = new Set();
  let canal = null;
  // modo de teste: as listas mostram só o mundo atual. Quem marca o que é teste é o próprio banco.
  let T = false;

  const perfil = async userId => ok(await sb.from('profiles').select('*').eq('id', userId).maybeSingle());
  function assinar() {
    if (canal) return;
    canal = sb.channel('mudancas')
      .on('postgres_changes', { event: '*', schema: 'public' }, payload => listeners.forEach(cb => cb(payload.table)))
      .subscribe();
  }

  return {
    modo: 'nuvem',
    async sessao() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return null;
      const p = await perfil(data.session.user.id).catch(() => null);
      if (!p || !p.ativo || !p.papel) { await sb.auth.signOut(); return null; }
      assinar();
      return p;
    },
    async login(username, senha) {
      ok(await sb.auth.signInWithPassword({ email: email(username), password: senha }));
      const { data } = await sb.auth.getUser();
      const p = await perfil(data.user.id);
      if (!p || !p.papel || !p.ativo) {
        await sb.auth.signOut();
        throw new Error(p && !p.ativo ? 'Este usuário está desativado' : 'Usuário ainda sem perfil. Peça ao administrador para definir o perfil.');
      }
      assinar();
      return p;
    },
    async logout() { if (canal) { sb.removeChannel(canal); canal = null; } await sb.auth.signOut(); },
    async existeAdmin() { return ok(await sb.rpc('existe_admin')); },
    async criarPrimeiroAdmin({ nome, username, senha }) {
      ok(await sb.auth.signUp({ email: email(username), password: senha, options: { data: { username: normUser(username), nome } } }));
      await sb.auth.signOut();
      return this.login(username, senha);
    },

    async listUsuarios() { return ok(await sb.from('profiles').select('*').order('nome')); },
    async criarUsuario({ nome, username, senha, papel }) {
      username = normUser(username);
      if (!username) throw new Error('Informe o usuário');
      if ((senha || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres');
      // cliente separado para não trocar a sessão do administrador
      const tmp = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, storageKey: 'lanch-tmp-signup' },
      });
      const d = ok(await tmp.auth.signUp({ email: email(username), password: senha, options: { data: { username, nome } } }));
      if (!d.user || (d.user.identities && d.user.identities.length === 0)) throw new Error('Esse usuário já existe');
      ok(await sb.from('profiles').update({ nome, papel, ativo: true }).eq('id', d.user.id));
    },
    async atualizarUsuario(id, patch) { ok(await sb.from('profiles').update(patch).eq('id', id)); },
    async definirSenha(id, senha) { ok(await sb.rpc('admin_definir_senha', { uid: id, nova: senha })); },

    async list(tabela) {
      let q = sb.from(tabela).select('*');
      if (tabela === 'caixas') q = q.eq('teste', T).order('aberto_em', { ascending: false }).limit(30);
      if (tabela === 'produtos') q = q.order('ordem').order('nome');
      if (tabela === 'favoritos') q = q.order('ordem').order('created_at');
      if (tabela === 'clientes') { q = q.order('nome'); if (!T) q = q.eq('teste', false); }
      return ok(await q);
    },
    async pedidosRecentes() {
      const lim = new Date(Date.now() - 3 * 864e5).toISOString();
      return ok(await sb.from('pedidos').select('*').eq('teste', T)
        .or(`criado_em.gte.${lim},and(pago.eq.false,status.neq.cancelado),status.in.(novo,preparo,pronto)`)
        .order('criado_em').limit(1000));
    },
    async pedidosPagosPeriodo(ini, fim) {
      return ok(await sb.from('pedidos').select('*').eq('teste', T).eq('pago', true).gte('pago_em', ini).lt('pago_em', fim).limit(10000));
    },
    async pedidosCanceladosPeriodo(ini, fim) {
      const { count, error } = await sb.from('pedidos').select('id', { count: 'exact', head: true })
        .eq('teste', T).eq('status', 'cancelado').gte('criado_em', ini).lt('criado_em', fim);
      if (error) throw new Error(traduzErro(error.message));
      return count || 0;
    },
    async caixasPeriodo(ini, fim) {
      return ok(await sb.from('caixas').select('*').eq('teste', T).gte('aberto_em', ini).lt('aberto_em', fim).order('aberto_em', { ascending: false }));
    },
    async pedidosDoCaixa(caixaId) {
      return ok(await sb.from('pedidos').select('*').eq('caixa_id', caixaId).eq('pago', true));
    },
    async insert(tabela, row) { return ok(await sb.from(tabela).insert(row).select().single()); },
    async update(tabela, id, patch, cond) {
      const q = sb.from(tabela).update(patch).eq('id', id);
      if (cond && cond.versao != null) {
        const r = ok(await q.eq('versao', cond.versao).select());
        if (!r.length) throw new Error('CONFLITO');
        return r[0];
      }
      return ok(await q.select().single());
    },
    async sistema() {
      const r = ok(await sb.from('sistema').select('*').eq('id', 1).maybeSingle()) || { modo_teste: false };
      T = !!r.modo_teste; return r;
    },
    async modoTeste(ligar) { const r = ok(await sb.rpc('modo_teste', { ligar: !!ligar })); T = !!r?.modo_teste; return r; },
    async pedido(id) { return ok(await sb.from('pedidos').select('*').eq('id', id).maybeSingle()); },
    async remove(tabela, id) { ok(await sb.from(tabela).delete().eq('id', id)); },
    async removeOnde(tabela, filtro) { ok(await sb.from(tabela).delete().match(filtro)); },
    async removeTudo(tabela) { ok(await sb.from(tabela).delete().not('id', 'is', null)); },
    async uploadImagem(blob) {
      const nome = `${uid()}.jpg`;
      ok(await sb.storage.from('produtos').upload(nome, blob, { contentType: 'image/jpeg', upsert: false }));
      return sb.storage.from('produtos').getPublicUrl(nome).data.publicUrl;
    },
    onChange(cb) { listeners.add(cb); },
  };
}

function traduzErro(m = '') {
  if (/Invalid login credentials/i.test(m)) return 'Usuário ou senha incorretos';
  if (/already registered|already exists/i.test(m)) return 'Esse usuário já existe';
  if (/Password should be at least/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres';
  if (/not authorized|confirm/i.test(m)) return m + ' — no Supabase, desative "Confirm email" (veja o LEIAME).';
  if (/Signups not allowed/i.test(m)) return 'Cadastro desativado no Supabase. Ative "Allow new users to sign up" (veja o LEIAME).';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão com a internet';
  if (/row-level security/i.test(m)) return 'Sem permissão para essa ação';
  return m;
}

async function temServidorRede() {
  if (!location.protocol.startsWith('http')) return false;
  try {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 2500);
    const r = await fetch('api/ping', { cache: 'no-store', signal: ac.signal }); clearTimeout(t);
    return r.ok && (await r.json()).modo === 'rede';
  } catch { return false; }
}

// rede interna tem prioridade: o mesmo código serve a lanchonete (node servidor.js)
// e o site publicado (GitHub Pages), que usa a nuvem
export const db = (await temServidorRede()) ? criarRede()
  : CONFIG.SUPABASE_URL && CONFIG.SUPABASE_KEY ? await criarNuvem() : criarDemo();
