# Registro de mudanças

## 2026-12-12 · Comanda nova destacada no caixa e som sem atraso

- O aviso de comanda nova (plim) toca duas vezes seguidas.
- **Comanda nova fica amarela, com a etiqueta "NOVA", e sobe para o topo** da lista do caixa até alguém abrir (no máximo 10 minutos). No computador, o título da aba mostra "(1) Nova comanda".
- **Som sem atraso:** no celular o som "adormecia" e só tocava no próximo toque na tela. Agora o sistema acorda o som antes de tocar e, no celular, também vibra.
- **Reserva:** a cada 15 segundos o caixa e a cozinha conferem se chegou comanda nova, caso a conexão em tempo real caia.

## 2026-12-11 · Relatórios em abas, caixa com relatório e busca por data

- **Relatórios** sempre abrem em **Hoje**. Em um dia só não aparecem os blocos de fim de semana.
- Três abas: **Resumo de vendas**, **Por cliente** (todos ou um cliente escolhido, com cada compra) e **Por grupo** (vendas por grupo de produto, com os produtos de cada um). Todas usam o período escolhido.
- **Por cliente:** campo para buscar o cliente pelo nome (filtra enquanto digita), sem precisar rolar a lista.
- **Caixas anteriores:** busca por data.
- **Relatório do caixa:** imprimir, enviar pelo WhatsApp, copiar ou baixar planilha (abre no Excel). Ao fechar o caixa, o sistema pergunta se quer imprimir ou enviar.
- **Contar dinheiro** mais compacto, com o total contado sempre à vista.
- Banco: nada muda. Só uma consulta nova de caixas por data.

## 2026-12-11 · Melhorias do primeiro dia de uso real

- **Receber mais rápido:** total grande no topo; um toque na forma já põe o valor todo. Dá para dividir com a mesma forma mais de uma vez (2 Pix, 2 cartões...). Desconto fica guardado em "Dar desconto".
- **Troco em notas:** quando tem troco em dinheiro, o sistema mostra quais notas dar (a combinação com menos notas e mais um ou dois jeitos com notas menores).
- **Comanda recebida no caixa sai da cozinha**, seja qual for o andamento. Cancelar o recebimento devolve para a cozinha como estava. Exceção pedida pelo dono: "Enviar e receber agora" (pagou antes) continua na cozinha até a cozinha entregar.
- **Som de comanda nova no caixa:** agora toca também quando a comanda vem de outro aparelho usando o mesmo usuário (antes só tocava se fosse outro usuário).
- **Fechar caixa:** resumo em cartões (total, cada forma, dinheiro que deve ter na gaveta) e passos 1 e 2. Uma confirmação só.
- **Delivery recebido no caixa fica "Entregue"** (não fica mais "Aguardando"/"Saiu para entrega"). Cancelar o recebimento volta a etapa de antes. Pago antes ("Enviar e receber agora") fica em aberto até a entrega ou até fechar o caixa. Os deliverys pagos de caixas já fechados se acertam sozinhos quando o Administrador abre o sistema.
- **Caixa gravado** sem conferência aparece como "gravado", não mais "falta conferir".
- **Comandas excluídas** ficam 30 minutos para voltar; depois somem das listas (continuam contando no relatório de excluídas).
- **Relatórios:** fim de semana agora é sexta, sábado e domingo. Novo bloco "Por cliente": quanto cada um comprou e o quê.
- **Cliente novo com um toque:** ao digitar um nome que não existe, aparece "+ Cadastrar". Comanda com nome igual a um cliente cadastrado já fica ligada a ele.
- Clientes que compraram em 11/12 foram cadastrados (só nome). Nenhuma venda foi alterada.

## 2026-12-11 · Comanda paga sai da cozinha

- Receber a comanda no caixa agora conta como **tudo entregue**: ela sai da cozinha na hora e aparece como "Entregue + Pago".
- **Cancelar o recebimento** devolve a comanda para a cozinha exatamente como estava (mesmo andamento e os mesmos itens que faltavam entregar).
- **"Enviar e receber agora"** (pagou antes de fazer) continua na cozinha, e a cozinha consegue começar, marcar pronto e entregar normalmente. Antes, a comanda paga ficava travada para a cozinha.
- Segurança: numa comanda paga, quem não é Administrador só muda o andamento da cozinha e da entrega. Preço, itens, nome, total e cancelar continuam só com o Administrador (no banco e no servidor da rede interna). Migração em `supabase/migracoes/2026-12-11-comanda-paga-cozinha.sql`.

## 2026-12-11 · Taxa de entrega no delivery

- Ao escolher **Delivery**, o aplicativo pergunta quanto cobrar da entrega (de R$ 0 a R$ 20), com botões rápidos (Grátis, R$ 3, 5, 8 e 10). Sem a taxa, a comanda não sai.
- A taxa entra no total da comanda, na tela de receber (Itens + Taxa de entrega), no texto para WhatsApp e na impressão do delivery.
- Dá para mudar a taxa depois em **Mudar** (tipo e cliente). Comanda paga não muda a taxa.
- O resumo do caixa mostra quanto entrou de taxas de entrega (já somado no total).
- Banco: coluna nova `taxa_entrega` (começa em 0, aceita só de 0 a 20). Migração em `supabase/migracoes/2026-12-11-taxa-entrega.sql`. O servidor da rede interna também recusa valores fora da faixa.

## 2026-12-09 · Banco mais fechado (Security Advisor)

Conferido no banco: RLS ligado nas 6 tabelas, nenhuma view, nenhuma chave `service_role` no código, no histórico do Git ou no site publicado (o aplicativo só usa a chave publishable).

Corrigido (migração em `supabase/migracoes/2026-12-09-seguranca.sql`, já aplicada e testada):

- **Funções internas fora da API:** `meu_papel` e as funções dos gatilhos foram para o schema `privado`, que a API não expõe. Ninguém consegue chamá-las de fora.
- **Visitante sem login:** perdeu todo acesso direto às tabelas (antes só o RLS barrava; agora nem a permissão existe).
- **Usuário logado:** perdeu permissões que o app não usa (TRUNCATE, REFERENCES, TRIGGER).
- **Função sem `search_path` fixo:** corrigida.

Security Advisor: de 12 avisos para 4, nenhum erro. Os 4 que restam são esperados: `existe_admin` (o app pergunta antes do login se o sistema já tem usuários; só responde sim ou não), `admin_definir_senha` (confere o papel antes de trocar a senha) e a proteção contra senhas vazadas, que só existe no plano pago do Supabase.

Sem mudança visível no aplicativo.

## 2026-12-08 · Auditoria de segurança

Auditoria completa: todos os arquivos versionados e ignorados, as 7 versões do histórico do Git, a configuração do GitHub (branches, tags, releases, ações, Pages), as regras do banco testadas ao vivo sem login e o servidor da rede interna.

Resultado: nenhum segredo publicado (nem no histórico). A única chave no código é a publishable do Supabase, pública por natureza; testado que ela sozinha não lê nem grava nada. Nenhuma credencial precisou ser trocada.

Corrigido:

- **Banco:** um cadastro novo só vira administrador se o sistema estiver vazio. Antes, se nenhum usuário tivesse o perfil `admin` (por exemplo, trocado para Caixa), o próximo cadastro feito por qualquer pessoa viraria administrador.
- **Código de terceiros:** a biblioteca do Supabase deixou de vir de um site externo (esm.sh) a cada abertura. Agora fica no projeto, em versão fixa (2.120.0) com integridade conferida, e a política de segurança do aplicativo só aceita scripts do próprio endereço.
- **Publicação:** o site passou a ter só os arquivos do aplicativo. Servidor, scripts, banco e documentação ficam apenas no repositório. As ações de publicação estão fixadas por hash.
- **Projeto:** nome do projeto no GitHub "Gestão Fácil Lanchonete", README, regras de segurança, `.env.example`.
- **Histórico:** mensagens de commit sem identificação de ferramenta de desenvolvimento.

Sem mudança visível no aplicativo.

## 2026-12-08 · Resumo de vendas e caixa completo

Resumo de vendas do fim de semana; editar vendas, troco e observação de caixa fechado; reabrir, gravar, desgravar e excluir caixa.

## 2026-12-08 · Tempo de espera, aviso no caixa e conferência

Níveis de atraso, plim no caixa, conferência ao fechar ou depois, comandas pagas saem da cozinha, controle de versão para vários garçons ao mesmo tempo.

## 2026-12-07 · Primeiras versões

Comandas, cozinha, caixa, cadastros, relatórios, versão para PC, favoritos.
