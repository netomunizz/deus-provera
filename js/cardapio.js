// ============================================================
//  Cardápio da Lanchonete Deus Proverá (Acarajé & Cia)
//  Usado para cadastrar os produtos de uma vez.
//  Grupos de opções:
//   - tipo 'escolha': o cliente escolhe 1 opção (com valor extra opcional)
//   - tipo 'retirar': ingredientes que já vêm; o cliente pode pedir para tirar
// ============================================================

// Ordem e ícone dos grupos de produtos
export const CATEGORIAS = [
  ['Acarajé', '🧆'],
  ['Pastel', '🥟'],
  ['Cachorro-quente', '🌭'],
  ['Hambúrguer', '🍔'],
  ['Sobremesa', '🍮'],
  ['Sucos e caldo de cana', '🧃'],
  ['Refrigerantes', '🥤'],
  ['Água', '💧'],
];

const PIMENTA = { nome: 'Pimenta', tipo: 'escolha', opcoes: [
  { nome: 'Com pimenta', extra: 0 }, { nome: 'Pouca pimenta', extra: 0 }, { nome: 'Sem pimenta', extra: 0 }] };
const servir = extraPrato => ({ nome: 'Servir', tipo: 'escolha', opcoes: [
  { nome: 'No papel', extra: 0 }, { nome: 'No prato', extra: extraPrato }] });
const retirar = (...ingredientes) => ({ nome: 'Ingredientes', tipo: 'retirar',
  opcoes: ingredientes.map(nome => ({ nome, extra: 0 })) });
const tamanho = (extraLitro) => ({ nome: 'Tamanho', tipo: 'escolha', opcoes: [
  { nome: 'Copo 500ml', extra: 0 }, { nome: 'Litro', extra: extraLitro }] });

const F = n => `img/produtos/${n}.jpg`;
// reajuste combinado com o dono: vale a partir desta data
export const REAJUSTE_2027 = '2027-01-01';
const R = preco => ({ reajuste_preco: preco, reajuste_em: REAJUSTE_2027 });

export function cardapio(uid) {
  let ordem = 0;
  const p = (categoria, nome, preco, emoji, imagem, grupos = []) => ({
    id: uid(), categoria, nome, preco, emoji, imagem_url: imagem ? F(imagem) : null, grupos, ativo: true, ordem: ++ordem, demo: false,
  });
  return [
    // Acarajé (no papel / no prato)
    { ...p('Acarajé', 'Acarajé Tradicional', 6, '🧆', 'acaraje', [servir(1), PIMENTA, retirar('Vatapá', 'Caruru', 'Salada', 'Camarão')]), ...R(7) },
    { ...p('Acarajé', 'Acarajé Especial', 8, '🧆', 'acaraje-misto', [servir(2), PIMENTA, retirar('Vatapá', 'Caruru', 'Salada', 'Camarão')]), ...R(10) },
    { ...p('Acarajé', 'Acarajé Misto (camarão P e G)', 12, '🧆', 'acaraje-misto', [PIMENTA, retirar('Vatapá', 'Caruru', 'Salada', 'Camarão pequeno', 'Camarão grande')]), ...R(13) },
    { ...p('Acarajé', 'Porção Mini Acarajé (10 un.)', 24, '🧆', 'acaraje', [PIMENTA]), ...R(30) },

    // Pastel
    p('Pastel', 'Pastel Queijo e Presunto', 12, '🥟', 'pastel', [retirar('Queijo', 'Presunto')]),
    p('Pastel', 'Pastel Carne com Queijo e Catupiry', 14, '🥟', 'pastel', [retirar('Carne', 'Queijo', 'Catupiry')]),
    p('Pastel', 'Pastel Frango com Queijo', 13, '🥟', 'pastel', [retirar('Frango', 'Queijo')]),
    p('Pastel', 'Pastel Frango, Queijo e Milho', 14, '🥟', 'pastel', [retirar('Frango', 'Queijo', 'Milho')]),
    p('Pastel', 'Pastel Calabresa com Queijo', 13, '🥟', 'pastel', [retirar('Calabresa', 'Queijo')]),
    p('Pastel', 'Pastel da Casa', 16, '🥟', 'pastel', [retirar('Queijo', 'Presunto', 'Calabresa', 'Frango', 'Catupiry')]),

    // Cachorro-quente
    p('Cachorro-quente', 'Cachorro-quente', 6, '🌭', 'cachorro'),
    p('Cachorro-quente', 'Cachorro-quente na Chapa', 12, '🌭', 'cachorro-chapa'),

    // Hambúrguer
    p('Hambúrguer', 'Hambúrguer', 10, '🍔', 'hamburguer'),
    p('Hambúrguer', 'X-Burguer', 12, '🍔', 'xburguer'),

    // Sobremesa
    p('Sobremesa', 'Pudim', 7, '🍮', 'pudim'),
    p('Sobremesa', 'Doce de Mamão', 10, '🍮', 'doce-mamao'),
    p('Sobremesa', 'Fatia de Bolo', 10, '🍮', 'bolo'),

    // Sucos e caldo de cana
    p('Sucos e caldo de cana', 'Caldo de Cana', 5, '🧃', 'caldo', [tamanho(5)]),
    p('Sucos e caldo de cana', 'Suco de Laranja', 4, '🍊', 'suco', [tamanho(4)]),
    p('Sucos e caldo de cana', 'Suco de Laranja com Cacau', 5, '🍊', 'suco-cacau', [tamanho(5)]),

    // Refrigerantes
    p('Refrigerantes', 'Coca-Cola 1 Litro', 8, '🥤', 'coca'),
    p('Refrigerantes', 'Pepsi 1 Litro', 7, '🥤', 'pepsi'),
    p('Refrigerantes', 'Antarctica 1 Litro', 7, '🥤', 'guarana'),
    p('Refrigerantes', 'Refrigerante 600ml', 6, '🥤', 'refri-600'),
    p('Refrigerantes', 'Refrigerante Lata 350ml', 3.5, '🥫', 'lata'),
    p('Refrigerantes', 'Refrigerante Lata 260ml', 3, '🥫', 'lata'),
    p('Refrigerantes', 'Tubaína', 4, '🥤', 'tubaina'),

    // Água
    p('Água', 'Água Mineral', 2.5, '💧', 'agua'),
  ];
}
