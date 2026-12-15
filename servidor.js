// ============================================================
//  Servidor da REDE INTERNA (para testar antes de ir para a nuvem)
//  Como usar, no computador da lanchonete:
//      node servidor.js
//  Depois abra no celular o endereço que aparecer (mesmo Wi-Fi).
//  Os dados ficam no arquivo dados-rede.json, nesta pasta.
//
//  Segurança:
//   - só entrega os arquivos do app (lista fechada); dados, código do
//     servidor, documentos e configurações nunca saem por aqui
//   - senhas guardadas com scrypt (nunca em texto)
//   - sessão vence em 7 dias; trocar a senha ou desativar derruba a sessão
//   - muitas senhas erradas seguidas bloqueiam o aparelho por 15 minutos
//   - quem não é Administrador não recebe pagamento nem mexe em caixa,
//     produtos ou comanda já paga
// ============================================================
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { criarStore, dadosIniciais, normUser } from './js/store.js';

const PASTA = path.dirname(fileURLToPath(import.meta.url));
const PORTA = Number(process.env.PORTA) || 8080;
const ARQ = path.join(PASTA, 'dados-rede.json');
const UPLOADS = path.join(PASTA, 'uploads');
const PAGINA_404 = path.join(PASTA, '404.html');

// ---------- senhas (scrypt) ----------
const SENHA_PADRAO = '123456';
const ehHash = s => typeof s === 'string' && s.startsWith('scrypt$');
function hashSenha(senha) {
  const sal = crypto.randomBytes(16);
  return `scrypt$${sal.toString('hex')}$${crypto.scryptSync(String(senha), sal, 64).toString('hex')}`;
}
function confere(senha, guardada) {
  if (!ehHash(guardada)) return false;
  const [, sal, h] = guardada.split('$');
  const a = crypto.scryptSync(String(senha), Buffer.from(sal, 'hex'), 64), b = Buffer.from(h, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ---------- dados ----------
let D;
try { D = JSON.parse(fs.readFileSync(ARQ, 'utf8')); } catch { D = { ...dadosIniciais(), sessoes: {} }; }
D.sessoes = D.sessoes || {};
// senhas antigas em texto viram hash na primeira vez que o servidor liga
let senhaPadrao = [];
for (const u of D.profiles) {
  if (!ehHash(u.senha)) { if (u.senha === SENHA_PADRAO) senhaPadrao.push(u.username); u.senha = hashSenha(u.senha || crypto.randomUUID()); }
  else if (confere(SENHA_PADRAO, u.senha)) senhaPadrao.push(u.username);
}

let gravando = null;
const gravar = () => {
  clearTimeout(gravando);
  gravando = setTimeout(() => {
    const tmp = ARQ + '.tmp';
    fs.writeFile(tmp, JSON.stringify(D), err => { if (!err) fs.rename(tmp, ARQ, () => { }); });
  }, 150);
};
const clientesSSE = new Set();
const store = criarStore(D, tabela => {
  gravar();
  for (const res of clientesSSE) res.write(`data: ${tabela}\n\n`);
});
gravar();

// ---------- sessões ----------
const VALIDADE = 7 * 864e5;
const novaSessao = id => { const t = crypto.randomBytes(32).toString('hex'); D.sessoes[t] = { u: id, exp: Date.now() + VALIDADE }; gravar(); return t; };
function usuarioDoToken(t) {
  if (typeof t !== 'string' || !Object.hasOwn(D.sessoes, t)) return null;
  const s = D.sessoes[t];
  if (typeof s !== 'object' || s.exp < Date.now()) { delete D.sessoes[t]; gravar(); return null; }
  return store.perfil(s.u);
}
const derrubarSessoes = (id, menos) => {
  for (const [t, s] of Object.entries(D.sessoes)) if ((s?.u ?? s) === id && t !== menos) delete D.sessoes[t];
  gravar();
};
// limpa sessões vencidas ou do formato antigo
for (const [t, s] of Object.entries(D.sessoes)) if (typeof s !== 'object' || s.exp < Date.now()) delete D.sessoes[t];

// ---------- tentativas de login ----------
const tentativas = new Map(); // ip -> { n, ate }
const bloqueado = ip => { const t = tentativas.get(ip); return t && t.ate > Date.now(); };
function errou(ip) {
  const t = tentativas.get(ip) || { n: 0, ate: 0 };
  t.n++; if (t.n >= 8) { t.ate = Date.now() + 15 * 60e3; t.n = 0; }
  tentativas.set(ip, t);
}

// ---------- permissões ----------
const ADMIN = ['admin', 'caixa'];
const SO_ADMIN = new Set(['listUsuarios', 'criarUsuario', 'atualizarUsuario', 'definirSenha', 'removeTudo', 'removeOnde',
  'pedidosPagosPeriodo', 'pedidosCanceladosPeriodo', 'pedidosDoCaixa', 'caixasPeriodo']);
const PERMITIDOS = new Set(['list', 'pedidosRecentes', 'pedido', 'insert', 'update', 'remove', 'sistema', 'modoTeste', ...SO_ADMIN]);
const CAMPOS_PAGAMENTO = ['pago', 'pago_em', 'pago_por', 'caixa_id', 'pagamento_grupo', 'pagamentos', 'troco', 'desconto'];
const PROIBIDAS = new Set(['__proto__', 'prototype', 'constructor']);

// tira chaves perigosas e o id (o servidor é quem decide o id)
function limpar(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('Dados inválidos');
  const r = {};
  for (const [k, v] of Object.entries(obj)) if (!PROIBIDAS.has(k) && k !== 'id') r[k] = v;
  return r;
}
// comanda paga: cozinha e garçom ainda podem marcar o andamento e a entrega (nada de valores nem itens)
const CAMPOS_ENTREGA = new Set(['itens', 'status', 'pronto_em', 'entregue_em', 'entregue_por', 'entrega', 'saiu_em', 'concluido_em']);
const semMarcas = it => { const { entregue, novo, ...r } = it || {}; return JSON.stringify(Object.keys(r).sort().map(k => [k, r[k]])); };
function soEntrega(p, row) {
  if (!Object.keys(row).every(k => CAMPOS_ENTREGA.has(k))) return false;
  if (Object.hasOwn(row, 'status') && !['novo', 'preparo', 'pronto', 'entregue'].includes(row.status)) return false;
  if (Object.hasOwn(row, 'itens')) {
    const a = row.itens, b = p.itens || [];
    if (!Array.isArray(a) || a.length !== b.length || a.some((it, i) => semMarcas(it) !== semMarcas(b[i]))) return false;
  }
  return true;
}
function autorizar(eu, fn, args) {
  const admin = ADMIN.includes(eu.papel);
  if (SO_ADMIN.has(fn) && !admin) return 'Sem permissão';
  if (!['insert', 'update', 'remove'].includes(fn)) return null;
  const t = args[0];
  if (['produtos', 'caixas', 'favoritos'].includes(t) && !admin) return 'Sem permissão';
  if (t === 'pedidos' && fn !== 'remove') {
    // taxa de entrega do delivery: de R$ 0 a R$ 20 (vale para todos, até o Administrador)
    const row = fn === 'insert' ? args[1] : args[2];
    if (row && Object.hasOwn(row, 'taxa_entrega')) {
      const v = row.taxa_entrega;
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 20) return 'A taxa de entrega vai de R$ 0 a R$ 20';
    }
  }
  if (t === 'clientes' && fn !== 'remove') {
    // taxa de entrega do cadastro: vazia ou de R$ 0 a R$ 20
    const row = fn === 'insert' ? args[1] : args[2];
    if (row && Object.hasOwn(row, 'taxa_entrega') && row.taxa_entrega !== null) {
      const v = row.taxa_entrega;
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 20) return 'A taxa de entrega vai de R$ 0 a R$ 20';
    }
  }
  if (admin) return null;
  if (fn === 'remove') return 'Só o Administrador pode apagar';
  if (t === 'pedidos') {
    const row = fn === 'insert' ? args[1] : args[2];
    if (CAMPOS_PAGAMENTO.some(k => Object.hasOwn(row, k))) return 'Só o Administrador recebe pagamentos';
    if (fn === 'update') {
      const p = D.pedidos.find(x => x.id === args[1]);
      if (p && p.pago && !soEntrega(p, row)) return 'Comanda já paga. Só o Administrador pode mexer';
    }
  }
  return null;
}

// ---------- respostas ----------
const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
  "font-src 'self'", "connect-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');
const SEGURANCA = {
  'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()', 'content-security-policy': CSP,
  'cross-origin-opener-policy': 'same-origin', 'x-robots-tag': 'noindex, nofollow',
};
const json = (res, status, obj) => {
  res.writeHead(status, { ...SEGURANCA, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
};
const lerCorpo = (req, limite) => new Promise((ok, falha) => {
  const partes = []; let tam = 0;
  req.on('data', c => { tam += c.length; if (tam > limite) { falha(new Error('Arquivo grande demais')); req.destroy(); } else partes.push(c); });
  req.on('end', () => ok(Buffer.concat(partes)));
  req.on('error', falha);
});
const ipDe = req => req.socket.remoteAddress || '?';

// ---------- API ----------
async function api(req, res, rota) {
  if (rota === '/api/ping') return json(res, 200, { ok: true, modo: 'rede' });

  if (rota === '/api/eventos') {
    const eu = usuarioDoToken(new URL(req.url, 'http://x').searchParams.get('t'));
    if (!eu) return json(res, 401, { erro: 'Sessão expirada' });
    res.writeHead(200, { ...SEGURANCA, 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
    res.write(': ok\n\n');
    clientesSSE.add(res);
    const batida = setInterval(() => res.write(': ping\n\n'), 25000);
    req.on('close', () => { clearInterval(batida); clientesSSE.delete(res); });
    return;
  }

  if (rota === '/api/imagem' && req.method === 'POST') {
    const eu = usuarioDoToken(req.headers['x-token']);
    if (!eu || !ADMIN.includes(eu.papel)) return json(res, 403, { erro: 'Sem permissão' });
    const buf = await lerCorpo(req, 5 * 1024 * 1024);
    // só aceita JPEG de verdade (o app sempre manda JPEG)
    if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return json(res, 400, { erro: 'Imagem inválida' });
    fs.mkdirSync(UPLOADS, { recursive: true });
    const nome = crypto.randomUUID() + '.jpg';
    fs.writeFileSync(path.join(UPLOADS, nome), buf);
    return json(res, 200, { url: 'uploads/' + nome });
  }

  if (rota === '/api/chamar' && req.method === 'POST') {
    let corpo;
    try { corpo = JSON.parse((await lerCorpo(req, 2 * 1024 * 1024)).toString('utf8')); }
    catch { return json(res, 400, { erro: 'Pedido inválido' }); }
    const { fn, token } = corpo || {};
    const args = Array.isArray(corpo?.args) ? corpo.args : [];
    try {
      if (fn === 'login') {
        const ip = ipDe(req);
        if (bloqueado(ip)) return json(res, 429, { erro: 'Muitas tentativas erradas. Espere 15 minutos.' });
        const u = D.profiles.find(p => p.username === normUser(String(args[0] || '')));
        if (!u || !confere(String(args[1] || ''), u.senha)) { errou(ip); return json(res, 400, { erro: 'Usuário ou senha incorretos' }); }
        tentativas.delete(ip);
        const perfil = store.perfil(u.id);
        if (!perfil) return json(res, 400, { erro: 'Este usuário está desativado' });
        return json(res, 200, { r: { token: novaSessao(u.id), perfil } });
      }
      if (fn === 'sessao') return json(res, 200, { r: usuarioDoToken(token) });
      if (fn === 'logout') { if (typeof token === 'string' && Object.hasOwn(D.sessoes, token)) delete D.sessoes[token]; gravar(); return json(res, 200, { r: true }); }

      const eu = usuarioDoToken(token);
      if (!eu) return json(res, 401, { erro: 'Sessão expirada. Entre de novo.' });
      if (typeof fn !== 'string' || !PERMITIDOS.has(fn)) return json(res, 400, { erro: 'Operação inválida' });
      if (fn === 'insert') args[1] = limpar(args[1]);
      if (fn === 'update') { args[2] = limpar(args[2]); args[3] = Number.isInteger(args[3]?.versao) ? { versao: args[3].versao } : undefined; }
      if (fn === 'pedido') args.splice(0, args.length, String(args[0]));
      const nega = autorizar(eu, fn, args);
      if (nega) return json(res, 403, { erro: nega });

      if (fn === 'modoTeste') {
        if (eu.papel !== 'admin') throw new Error('Só o Administrador liga ou desliga o modo de teste');
        return json(res, 200, { r: store.modoTeste(args[0] === true, eu.nome || eu.username || '') });
      }
      if (fn === 'criarUsuario') {
        const u = limpar(args[0]);
        if (String(u.senha || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres');
        if (!['admin', 'caixa', 'garcom', 'cozinha'].includes(u.papel)) throw new Error('Perfil inválido');
        store.criarUsuario({ nome: String(u.nome || ''), username: String(u.username || ''), senha: '______', papel: u.papel });
        const novo = D.profiles.find(p => p.username === normUser(String(u.username)));
        novo.senha = hashSenha(u.senha); gravar();
        return json(res, 200, { r: null });
      }
      if (fn === 'definirSenha') {
        const [id, senha] = args;
        if (String(senha || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres');
        const u = D.profiles.find(p => p.id === id); if (!u) throw new Error('Usuário não encontrado');
        u.senha = hashSenha(senha);
        derrubarSessoes(id, token);
        store.atualizarUsuario(id, {}); // grava e avisa os aparelhos
        return json(res, 200, { r: null });
      }
      if (fn === 'atualizarUsuario') {
        const patch = limpar(args[1]);
        if (patch.papel !== undefined && !['admin', 'caixa', 'garcom', 'cozinha', null].includes(patch.papel)) throw new Error('Perfil inválido');
        store.atualizarUsuario(args[0], patch);
        if (patch.ativo === false || patch.papel === null) derrubarSessoes(args[0]);
        return json(res, 200, { r: null });
      }
      return json(res, 200, { r: store[fn](...args) ?? null });
    } catch (e) { return json(res, 400, { erro: e.message }); }
  }
  json(res, 404, { erro: 'Não encontrado' });
}

// ---------- arquivos do app (lista fechada) ----------
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};
const ARQUIVOS_RAIZ = new Set(['index.html', '404.html', 'manifest.webmanifest', 'sw.js', 'robots.txt']);
const PASTAS = new Set(['css', 'js', 'img', 'icons', 'assets', 'uploads']);
const NAO_JS = new Set(['js/config.exemplo.js']);

function pagina404(res) {
  fs.readFile(PAGINA_404, (err, buf) => {
    res.writeHead(404, { ...SEGURANCA, 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
    res.end(err ? 'Página não encontrada' : buf);
  });
}
function estatico(req, res, rota) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, SEGURANCA); return res.end(); }
  let rel;
  try { rel = decodeURIComponent(rota).replace(/^\/+/, ''); } catch { return pagina404(res); }
  if (rel === '') rel = 'index.html';
  const partes = rel.split('/');
  const ext = path.extname(rel).toLowerCase();
  const permitido = !rel.includes('\\') && !rel.includes('\0') && partes.every(p => p && p !== '.' && p !== '..' && !p.startsWith('.'))
    && TIPOS[ext] && !NAO_JS.has(rel)
    && (partes.length === 1 ? ARQUIVOS_RAIZ.has(rel) : PASTAS.has(partes[0]));
  if (!permitido) return pagina404(res);
  const arq = path.resolve(PASTA, ...partes);
  if (!arq.startsWith(PASTA + path.sep)) return pagina404(res);
  fs.readFile(arq, (err, buf) => {
    if (err) return pagina404(res);
    res.writeHead(200, { ...SEGURANCA, 'content-type': TIPOS[ext], 'cache-control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : buf);
  });
}

http.createServer(async (req, res) => {
  let rota;
  try { rota = new URL(req.url, 'http://x').pathname; } catch { res.writeHead(400); return res.end(); }
  try {
    if (rota.startsWith('/api/')) await api(req, res, rota);
    else estatico(req, res, rota);
  } catch (e) { if (!res.headersSent) json(res, 500, { erro: 'Erro no servidor' }); console.error(e); }
}).listen(PORTA, '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
  console.log('\n  Deus Proverá: servidor da rede interna ligado\n');
  console.log(`  Neste computador:  http://localhost:${PORTA}`);
  ips.forEach(ip => console.log(`  No celular:        http://${ip}:${PORTA}`));
  if (senhaPadrao.length) console.log(`\n  ATENÇÃO: estes usuários ainda usam a senha de teste 123456: ${senhaPadrao.join(', ')}.\n  Troque antes de usar de verdade: desligue o servidor e rode  node definir-senhas.js`);
  console.log('\n  Deixe esta janela aberta enquanto estiver usando. Ctrl+C para desligar.\n');
});
