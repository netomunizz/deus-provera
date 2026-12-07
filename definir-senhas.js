// ============================================================
//  Definir as senhas dos usuários da REDE INTERNA
//  Como usar (com o servidor DESLIGADO):
//      node definir-senhas.js
//  Para cada usuário, digite a senha nova (ela não aparece na tela)
//  ou aperte Enter para deixar como está.
//  As senhas ficam guardadas embaralhadas (scrypt) em dados-rede.json.
//  Este arquivo nunca é entregue pelo servidor para os celulares.
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dadosIniciais } from './js/store.js';

const PASTA = path.dirname(fileURLToPath(import.meta.url));
const ARQ = path.join(PASTA, 'dados-rede.json');
const PORTA = Number(process.env.PORTA) || 8080;
const PAPEL = { admin: 'Administrador', caixa: 'Administrador', garcom: 'Garçom', cozinha: 'Cozinha' };

// mesmo formato usado pelo servidor.js
const hashSenha = senha => {
  const sal = crypto.randomBytes(16);
  return `scrypt$${sal.toString('hex')}$${crypto.scryptSync(String(senha), sal, 64).toString('hex')}`;
};

// lê uma linha sem mostrar o que é digitado (aparece * no lugar)
const TTY = !!process.stdin.isTTY;
let buffer = '', esperando = null;
process.stdin.setEncoding('utf8');
process.stdin.on('data', c => {
  for (const ch of c) {
    if (ch === '\u0003') { process.stdout.write('\nCancelado. Nada foi alterado.\n'); process.exit(1); }
    if (ch === '\r' || ch === '\n') {
      if (TTY) process.stdout.write('\n');
      const linha = buffer; buffer = '';
      if (esperando) { const f = esperando; esperando = null; f(linha); }
      else filaLinhas.push(linha);
      continue;
    }
    if (ch === '\u007f' || ch === '\b') { if (buffer) { buffer = buffer.slice(0, -1); if (TTY) process.stdout.write('\b \b'); } continue; }
    if (ch >= ' ') { buffer += ch; if (TTY) process.stdout.write('*'); }
  }
});
process.stdin.on('end', () => { if (esperando) { console.log('\nEntrada encerrada. Nada foi alterado.'); process.exit(1); } });
const filaLinhas = [];
function perguntarEscondido(texto) {
  process.stdin.resume();
  process.stdout.write(texto);
  if (filaLinhas.length) { const l = filaLinhas.shift(); if (!TTY) process.stdout.write('\n'); return Promise.resolve(l); }
  return new Promise(res => { esperando = l => { if (!TTY) process.stdout.write('\n'); res(l); }; });
}

async function servidorLigado() {
  try {
    const r = await fetch(`http://localhost:${PORTA}/api/ping`, { signal: AbortSignal.timeout(1500) });
    return r.ok;
  } catch { return false; }
}

if (!TTY && !process.env.DP_TESTE) { console.log('Rode este comando direto no PowerShell ou no Prompt de Comando.'); process.exit(1); }
if (TTY) process.stdin.setRawMode(true);
process.stdin.pause();
if (await servidorLigado()) {
  console.log(`\n  O servidor está ligado (porta ${PORTA}). Feche a janela dele (Ctrl+C) e rode este comando de novo.\n`);
  process.exit(1);
}

let D;
try { D = JSON.parse(fs.readFileSync(ARQ, 'utf8')); }
catch { D = { ...dadosIniciais(), sessoes: {} }; console.log('\n  Ainda não havia dados. Criando com o cardápio e os usuários padrão.'); }
D.sessoes = D.sessoes || {};

console.log('\n  Senhas dos usuários da lanchonete');
console.log('  Pelo menos 6 caracteres. Não use 123456. Aperte Enter para manter a senha atual.\n');

const trocados = [];
for (const u of D.profiles) {
  const nome = `${u.username} (${PAPEL[u.papel] || 'sem perfil'}${u.ativo === false ? ', desativado' : ''})`;
  for (;;) {
    const s1 = await perguntarEscondido(`  Senha nova para ${nome}: `);
    if (!s1) { console.log('    mantida.\n'); break; }
    if (s1.length < 6) { console.log('    Muito curta. Use pelo menos 6 caracteres.'); continue; }
    if (/^(123456|1234567|12345678|654321|000000|111111)$/.test(s1) || s1.toLowerCase() === u.username) {
      console.log('    Essa senha é fácil de adivinhar. Escolha outra.'); continue;
    }
    const s2 = await perguntarEscondido('  Repita a senha: ');
    if (s1 !== s2) { console.log('    As duas não são iguais. Tente de novo.'); continue; }
    u.senha = hashSenha(s1);
    // derruba quem estava logado com a senha antiga
    for (const [t, s] of Object.entries(D.sessoes)) if ((s?.u ?? s) === u.id) delete D.sessoes[t];
    trocados.push(u.username);
    console.log('    trocada.\n');
    break;
  }
}

// senhas que ficaram em texto (nunca trocadas) também são embaralhadas
for (const u of D.profiles) if (!String(u.senha || '').startsWith('scrypt$')) u.senha = hashSenha(u.senha || crypto.randomUUID());

const tmp = ARQ + '.tmp';
fs.writeFileSync(tmp, JSON.stringify(D));
fs.renameSync(tmp, ARQ);

console.log(trocados.length
  ? `  Pronto. Senhas trocadas: ${trocados.join(', ')}.`
  : '  Nenhuma senha foi trocada.');
console.log('  Agora ligue o servidor:  node servidor.js\n');
if (TTY) process.stdin.setRawMode(false);
process.exit(0);
