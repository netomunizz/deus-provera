# Registro de mudanças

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
