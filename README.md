# Gestão Fácil Lanchonete

Sistema de pedidos, cozinha e caixa para lanchonete, pensado para o celular e que também funciona no computador. Uso interno, sem emissão de nota fiscal.

- Comandas por mesa, balcão e delivery, com favoritos (itens já montados).
- Fila da cozinha com aviso sonoro e tempo de espera (atraso em 20, 30 e 60 minutos).
- Caixa com recebimento em várias formas, juntar comandas, conferência, edição e gravação do caixa.
- Resumo de vendas pensado para quem abre no fim de semana.
- Funciona como aplicativo instalado (PWA), modo claro e escuro.

## Como funciona

| Modo | Quando acontece | Onde ficam os dados |
|---|---|---|
| Nuvem | `SUPABASE_URL` e `SUPABASE_KEY` preenchidos em `js/config.js` | Supabase (PostgreSQL com regras de acesso por perfil) |
| Rede interna | `node servidor.js` num computador da lanchonete | Arquivo local `dados-rede.json` (fora do Git) |
| Demonstração | Nenhum dos dois | Só no aparelho |

Tecnologias: HTML, CSS e JavaScript sem framework e sem etapa de build; Node.js 18+ apenas para o servidor da rede interna (sem dependências); Supabase (Auth, banco, Realtime e Storage) no modo nuvem.

## Estrutura

```
index.html, 404.html, manifest.webmanifest, sw.js   aplicativo (PWA)
css/, js/, img/, icons/, assets/                    telas, lógica, imagens e fontes
js/vendor/                                          biblioteca do Supabase em versão fixa
servidor.js, definir-senhas.js                      servidor da rede interna (não vão para o site)
supabase/schema.sql                                 banco, regras de acesso (RLS) e funções
.github/workflows/pages.yml                         publica só os arquivos do aplicativo
```

## Instalação e uso

O passo a passo completo (Supabase, GitHub Pages, rede interna, primeiro acesso e dia a dia) está em [LEIAME.md](LEIAME.md).

Resumo da rede interna:

```
node servidor.js            # liga o servidor (porta 8080; outra porta: PORTA=9000)
node definir-senhas.js      # troca as senhas, com o servidor desligado
```

## Configuração

- `js/config.js` guarda só valores públicos: o endereço do projeto Supabase e a chave **publishable/anon**, que existe para ficar no aplicativo. Quem protege os dados são as regras de acesso do banco.
- Nunca coloque a chave `service_role` (ou `sb_secret_...`), senhas ou tokens em nenhum arquivo deste repositório.
- Variáveis de ambiente usadas: veja [.env.example](.env.example).

## Mais informações

- [SEGURANCA.md](SEGURANCA.md): como avisar sobre um problema e regras para não expor segredos.
- [MUDANCAS.md](MUDANCAS.md): registro das alterações.
