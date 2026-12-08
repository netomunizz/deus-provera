# Segurança

## Encontrou um problema?

Não abra uma issue pública. Fale diretamente com o responsável pelo repositório pelo GitHub.

## Regras para quem mexe no projeto

- Nunca coloque no repositório senhas, tokens, a chave `service_role` / `sb_secret_` do Supabase, arquivos `.env`, `dados-rede.json` ou a pasta `uploads/`. O `.gitignore` já bloqueia esses arquivos.
- O `js/config.js` só pode ter valores públicos: o endereço do projeto Supabase e a chave publishable/anon.
- Se um segredo for publicado por engano, troque-o no painel do serviço antes de qualquer outra coisa. Apagar do Git não basta.
- Permissões são conferidas no servidor e no banco, nunca só na tela.
