# Registro de mudanças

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
