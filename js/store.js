// ============================================================
//  Armazenamento simples em memória (usado no modo demonstração,
//  dentro do navegador, e no servidor da rede interna, no Node).
//  D = { profiles, produtos, clientes, caixas, pedidos }
// ============================================================
import { cardapio } from './cardapio.js';

export const uid = () =>
  (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() :
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    }));

export const normUser = s => (s || '').trim().toLowerCase()
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9._-]/g, '');

export const hojeStr = (d = new Date()) => {
  const z = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};

const DIAS_RECENTES = 3;
const clone = x => JSON.parse(JSON.stringify(x));
const semSenha = u => { const { senha, ...r } = u; return r; };

// Dados de partida: usuários de teste + cardápio
export function dadosIniciais() {
  const agora = new Date().toISOString();
  return {
    profiles: [
      { id: uid(), username: 'admin', nome: 'Administrador', papel: 'admin', ativo: true, senha: '123456' },
      { id: uid(), username: 'caixa', nome: 'Caixa', papel: 'caixa', ativo: true, senha: '123456' },
      { id: uid(), username: 'garcom', nome: 'Garçom', papel: 'garcom', ativo: true, senha: '123456' },
      { id: uid(), username: 'cozinha', nome: 'Cozinha', papel: 'cozinha', ativo: true, senha: '123456' },
    ],
    produtos: cardapio(uid).map(p => ({ ...p, created_at: agora })),
    clientes: [], caixas: [], pedidos: [],

  };
}
// favoritos de partida: itens que mais saem, já montados
export function favoritosIniciais(produtos) {
  const acha = n => produtos.find(p => p.nome === n);
  const esc = (p, escolhas) => p.grupos.map(g => g.tipo === 'retirar' ? [] : Math.max(0, g.opcoes.findIndex(o => o.nome === escolhas[g.nome])));
  const lista = [
    ['Acarajé Tradicional', { Servir: 'No prato', Pimenta: 'Sem pimenta' }],
    ['Acarajé Especial', { Servir: 'No prato', Pimenta: 'Sem pimenta' }],
    ['Caldo de Cana', { Tamanho: 'Copo 500ml' }],
    ['Coca Cola 1L', {}],
  ];
  let ordem = 0;
  return lista.map(([n, e]) => { const p = acha(n); return p && { id: uid(), produto_id: p.id, escolhas: esc(p, e), ordem: ++ordem, created_at: new Date().toISOString() }; }).filter(Boolean);
}

const DEFAULTS = {
  pedidos: { status: 'novo', versao: 0, itens: [], subtotal: 0, desconto: 0, total: 0, pago: false, pagamentos: [], troco: 0, obs: '', mesa: '', pagamento_grupo: null, tipo: 'local', endereco: '', entrega: null, taxa_entrega: 0 },
  produtos: { grupos: [], ativo: true, ordem: 0, demo: false, emoji: '🍽️', imagem_url: null, categoria: '', reajuste_preco: null, reajuste_em: null },
  clientes: { demo: false },
  caixas: { troco_inicial: 0 },
  favoritos: { escolhas: [], ordem: 0 },
};
const TABELAS = ['produtos', 'clientes', 'caixas', 'pedidos', 'favoritos'];
const tab = t => { if (!TABELAS.includes(t)) throw new Error('Tabela inválida'); return t; };

// salvar(tabela) é chamado depois de cada alteração
export function criarStore(D, salvar) {
  if (!Array.isArray(D.favoritos)) D.favoritos = favoritosIniciais(D.produtos || []);
  if (!D.sistema) D.sistema = { id: 1, modo_teste: false, teste_desde: null, teste_por: null };
  // modo de teste: o que é lançado ganha a marca; as listas mostram só o mundo atual (teste ou real)
  const T = () => !!D.sistema.modo_teste;
  const doMundo = x => !!x.teste === T();
  function inserirPedido(row) {
    const r = { ...DEFAULTS.pedidos, id: uid(), criado_em: new Date().toISOString(), ...row, teste: T() };
    r.dia = hojeStr(new Date(r.criado_em));
    r.numero = D.pedidos.filter(p => p.dia === r.dia && !!p.teste === r.teste).reduce((m, p) => Math.max(m, p.numero), 0) + 1;
    D.pedidos.push(r);
    return r;
  }
  return {
    login(username, senha) {
      const u = D.profiles.find(p => p.username === normUser(username));
      if (!u || u.senha !== senha) throw new Error('Usuário ou senha incorretos');
      if (!u.ativo || !u.papel) throw new Error('Este usuário está desativado');
      return semSenha(u);
    },
    perfil(id) {
      const u = D.profiles.find(p => p.id === id);
      return u && u.ativo && u.papel ? semSenha(u) : null;
    },
    listUsuarios() { return clone(D.profiles.map(semSenha)); },
    criarUsuario({ nome, username, senha, papel }) {
      username = normUser(username);
      if (!username) throw new Error('Informe o usuário');
      if ((senha || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres');
      if (D.profiles.some(p => p.username === username)) throw new Error('Esse usuário já existe');
      D.profiles.push({ id: uid(), username, nome, papel, ativo: true, senha });
      salvar('profiles');
    },
    atualizarUsuario(id, patch) {
      const u = D.profiles.find(p => p.id === id); if (!u) throw new Error('Usuário não encontrado');
      const { nome, papel, ativo } = patch;
      Object.assign(u, Object.fromEntries(Object.entries({ nome, papel, ativo }).filter(([, v]) => v !== undefined)));
      salvar('profiles');
    },
    definirSenha(id, senha) {
      if ((senha || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres');
      const u = D.profiles.find(p => p.id === id); if (!u) throw new Error('Usuário não encontrado');
      u.senha = senha; salvar('profiles');
    },

    list(t) {
      tab(t);
      if (t === 'caixas') return clone(D.caixas.filter(doMundo).sort((a, b) => b.aberto_em.localeCompare(a.aberto_em)).slice(0, 30));
      if (t === 'produtos') return clone([...D.produtos].sort((a, b) => (a.ordem || 0) - (b.ordem || 0) || a.nome.localeCompare(b.nome)));
      if (t === 'clientes') return clone(D.clientes.filter(c => T() || !c.teste).sort((a, b) => a.nome.localeCompare(b.nome)));
      if (t === 'favoritos') return clone([...D.favoritos].sort((a, b) => (a.ordem || 0) - (b.ordem || 0)));
      return clone(D[t]);
    },
    pedidosRecentes() {
      const lim = new Date(Date.now() - DIAS_RECENTES * 864e5).toISOString();
      return clone(D.pedidos.filter(p => doMundo(p)).filter(p => p.criado_em >= lim ||
        (!p.pago && p.status !== 'cancelado') || ['novo', 'preparo', 'pronto'].includes(p.status))
        .sort((a, b) => a.criado_em.localeCompare(b.criado_em)));
    },
    pedidosPagosPeriodo(ini, fim) { return clone(D.pedidos.filter(p => doMundo(p) && p.pago && p.pago_em >= ini && p.pago_em < fim)); },
    pedidosCanceladosPeriodo(ini, fim) {
      return D.pedidos.filter(p => doMundo(p) && p.status === 'cancelado' && p.criado_em >= ini && p.criado_em < fim).length;
    },
    caixasPeriodo(ini, fim) { return clone(D.caixas.filter(c => doMundo(c) && c.aberto_em >= ini && c.aberto_em < fim).sort((a, b) => b.aberto_em.localeCompare(a.aberto_em))); },
    pedidosDoCaixa(caixaId) { return clone(D.pedidos.filter(p => p.caixa_id === caixaId && p.pago)); },
    insert(t, row) {
      tab(t);
      let r;
      if (t === 'pedidos') r = inserirPedido(row);
      else {
        r = { ...DEFAULTS[t], id: uid(), created_at: new Date().toISOString(), ...row };
        if (['caixas', 'clientes'].includes(t)) r.teste = T();
        if (t === 'caixas') r.aberto_em = r.aberto_em || new Date().toISOString();
        D[t].push(r);
      }
      salvar(t); return clone(r);
    },
    // cond.versao: só grava se ninguém mexeu nesse meio tempo (vários garçons na mesma comanda)
    update(t, id, patch, cond) {
      const r = D[tab(t)].find(x => x.id === id);
      if (!r) throw new Error('Registro não encontrado');
      if (cond && cond.versao != null && (r.versao || 0) !== cond.versao) throw new Error('CONFLITO');
      const p = clone(patch); delete p.versao; delete p.teste; // a marca de teste nunca muda
      if (t === 'pedidos' && p.caixa_id) {
        const cx = D.caixas.find(c => c.id === p.caixa_id);
        if (cx && !!cx.teste !== !!r.teste) throw new Error('Comanda e caixa precisam ser os dois de teste ou os dois reais');
      }
      Object.assign(r, p);
      if (t === 'pedidos') r.versao = (r.versao || 0) + 1;
      salvar(t); return clone(r);
    },
    pedido(id) { const r = D.pedidos.find(x => x.id === id); return r ? clone(r) : null; },
    remove(t, id) { D[tab(t)] = D[t].filter(x => x.id !== id); salvar(t); },
    removeOnde(t, filtro) {
      D[tab(t)] = D[t].filter(x => !Object.entries(filtro).every(([k, v]) => x[k] === v)); salvar(t);
    },
    removeTudo(t) { D[tab(t)] = []; salvar(t); },
    sistema() { return clone(D.sistema); },
    // ligar: só sem comanda aberta de verdade. Desligar: apaga só o que é teste.
    modoTeste(ligar, nome = '') {
      if (ligar) {
        const abertas = D.pedidos.filter(p => !p.teste && !p.pago && p.status !== 'cancelado').length;
        if (abertas) throw new Error(`Existem ${abertas} comanda(s) aberta(s) de verdade. Receba ou exclua antes de ligar o teste.`);
        D.sistema = { id: 1, modo_teste: true, teste_desde: new Date().toISOString(), teste_por: nome };
        salvar('sistema'); return { modo_teste: true };
      }
      const n = t => D[t].filter(x => x.teste).length;
      const r = { modo_teste: false, comandas: n('pedidos'), caixas: n('caixas'), clientes: n('clientes') };
      for (const t of ['pedidos', 'caixas', 'clientes']) D[t] = D[t].filter(x => !x.teste);
      D.sistema = { id: 1, modo_teste: false, teste_desde: null, teste_por: null };
      salvar('sistema'); return r;
    },
  };
}
