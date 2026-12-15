# NossaMesa

**Gestão simples para restaurantes.** Sistema de comandas, cozinha e caixa feito para o celular, que também funciona no computador. Uso interno, sem emissão de nota fiscal.

## Por que este projeto existe

O projeto nasceu da ideia de agilizar o atendimento no restaurante familiar da minha esposa. Antes, os pedidos eram anotados no papel, a cozinha dependia de recados e o fechamento do caixa levava tempo e dava margem a erro.

Desenvolvi o sistema pensando em quem usa todos os dias:

- **Para quem atende:** lançar uma comanda leva poucos toques, com os itens mais pedidos já montados (favoritos), e a comanda chega na hora à cozinha e ao caixa.
- **Para a cozinha:** uma fila clara, com aviso sonoro de pedido novo e o tempo de espera de cada comanda à vista.
- **Para o caixa:** receber em várias formas de pagamento, juntar comandas da mesma mesa, conferir e fechar o caixa sem fazer conta no papel.
- **Para os clientes:** pedido certo, menos espera e entrega com a taxa já combinada para cada cliente.
- **Para o dono:** relatórios do dia, da semana e do mês, com o que mais vende, por cliente e por forma de pagamento, enviados por WhatsApp ou em PDF.

Tudo foi pensado para pessoas que não têm costume com tecnologia: letras grandes, botões grandes, poucas telas e palavras simples.

## O que ele faz

- Comandas de mesa, balcão e delivery, com opções por item (por exemplo, com ou sem pimenta) e observações.
- Fila da cozinha com aviso sonoro e alerta de atraso.
- Caixa com dinheiro, Pix, crédito e débito, troco, desconto, pré-fechamento e conferência.
- Cadastro de clientes com a taxa de entrega de cada um.
- Relatórios com dia a dia, mais vendidos, horários de movimento e exportação.
- Troca de preços em lote, na hora ou agendada.
- Modo de teste: um ambiente de treino que não mistura nada com as vendas de verdade e é apagado ao desligar.
- Funciona como aplicativo instalado no celular (PWA), com modo claro e escuro.

## Tecnologia

- **Aplicativo:** HTML, CSS e JavaScript puros, sem framework e sem etapa de build. Publicado no GitHub Pages.
- **Banco e login:** Supabase (PostgreSQL, Auth e Realtime). As mudanças aparecem em todos os aparelhos ao mesmo tempo.
- **Modo sem internet:** um servidor Node.js (18 ou mais novo, sem dependências) que roda num computador do próprio restaurante.
- **Modo demonstração:** se nenhum dos dois estiver configurado, o app funciona só no aparelho, para conhecer o sistema.

| Modo | Quando é usado | Onde ficam os dados |
|---|---|---|
| Nuvem | `js/config.js` com o endereço do Supabase | Supabase, com regras de acesso por cargo |
| Rede interna | `node servidor.js` num computador do restaurante | Arquivo local `dados-rede.json`, fora do Git |
| Demonstração | Nenhum dos dois | Só no aparelho |

## Segurança: as regras

- **Cada pessoa tem um cargo:** administrador, caixa, garçom ou cozinha. Cada cargo vê e faz só o que precisa.
- **As permissões são conferidas no banco, não na tela.** Todas as tabelas têm regras de acesso (Row Level Security). Mesmo quem tentar mexer por fora do aplicativo recebe "acesso negado".
- **Comanda paga é protegida.** Garçom e cozinha não recebem pagamento, não mexem em valores, em preços nem no caixa. O banco recusa a mudança mesmo se alguém tentar.
- **Teste nunca se mistura com venda real.** O próprio banco marca o que é feito no modo de teste e não deixa essa marca ser trocada.
- **Nenhum segredo no código.** O repositório só tem o endereço do projeto e a chave pública (publishable), que existe justamente para ficar no aplicativo. Senhas, tokens, a chave secreta do Supabase, arquivos `.env` e os dados do restaurante nunca entram no Git, e o `.gitignore` bloqueia esses arquivos.
- **O site publica só o necessário.** O GitHub Pages recebe apenas os arquivos do aplicativo. O código do servidor, o banco e a documentação interna ficam de fora.
- **Cópia de segurança diária** do banco, guardada em local privado.

## Por que é seguro

- **Sem login, ninguém vê nada.** Testado na prática: com a chave pública, sem entrar, todas as tabelas respondem "acesso negado".
- **Criar uma conta por fora não adianta.** Toda conta nova nasce sem cargo, e sem cargo o banco não mostra nem deixa mudar nada. Só quem gerencia a equipe (administrador ou caixa) pode dar um cargo a alguém.
- **Senhas nunca ficam guardadas em texto.** Na nuvem, o login é feito pelo Supabase Auth. Na rede interna, as senhas são guardadas embaralhadas (scrypt), a sessão vence em 7 dias e várias senhas erradas seguidas bloqueiam o aparelho por 15 minutos.
- **O navegador também ajuda.** A página tem uma política de conteúdo (Content-Security-Policy) que só deixa rodar o código do próprio site, não envia o endereço de origem para outros sites e pede aos buscadores para não mostrarem o sistema.
- **Bibliotecas fixas:** a biblioteca do Supabase fica numa versão fixa dentro do projeto, sem baixar código de terceiros na hora.

Encontrou um problema de segurança? Veja [SEGURANCA.md](SEGURANCA.md).

## Estrutura

```
index.html, 404.html, manifest.webmanifest, sw.js   aplicativo (PWA)
css/, js/, img/, icons/, assets/                    telas, lógica, imagens e fontes
js/vendor/                                          biblioteca do Supabase em versão fixa
servidor.js, definir-senhas.js                      servidor da rede interna (não vão para o site)
supabase/schema.sql                                 banco, regras de acesso e funções
supabase/migracoes/                                 cada mudança no banco, com data
.github/workflows/pages.yml                         publica só os arquivos do aplicativo
```

## Instalação e uso

O passo a passo completo (Supabase, GitHub Pages, rede interna, primeiro acesso e dia a dia) está em [LEIAME.md](LEIAME.md).

Rede interna, em resumo:

```
node servidor.js            # liga o servidor (porta 8080; outra porta: PORTA=9000)
node definir-senhas.js      # troca as senhas, com o servidor desligado
```

Variáveis de ambiente usadas: veja [.env.example](.env.example).

## Mudanças

O registro das alterações fica em [MUDANCAS.md](MUDANCAS.md).
