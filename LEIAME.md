# Deus Proverá: sistema da lanchonete

Sistema de pedidos, cozinha e caixa feito para o celular. Também funciona no notebook. É só para uso interno e não emite nota fiscal.

## Perfis

| Perfil | O que faz |
|---|---|
| Administrador | Tudo, mais cadastros (produtos, clientes, usuários) e relatórios |
| Caixa | Mesmo que Administrador (o perfil aparece com esse nome) |
| Garçom | Faz tudo na comanda (pedir, pôr e tirar itens, entregar, delivery, excluir), menos receber |
| Cozinha | Igual ao garçom, e cuida da fila: Começar a fazer, depois Está pronto. Toca um aviso a cada pedido novo |

## Os três modos (o sistema escolhe sozinho)

- **Rede interna (teste):** acontece quando você roda `node servidor.js` num computador da lanchonete. Todos os celulares no mesmo Wi-Fi compartilham os dados, e a cozinha e o caixa se atualizam sozinhos. Os dados ficam no arquivo `dados-rede.json`.
- **Nuvem:** acontece quando `SUPABASE_URL` e `SUPABASE_KEY` estão preenchidos em `js/config.js`. Tem login de verdade e funciona de qualquer lugar.
- **Demonstração:** acontece quando não há nenhum dos dois, por exemplo no GitHub Pages ainda sem Supabase. Os dados ficam só no aparelho.

## Testar na rede interna

1. Instale o Node.js (<https://nodejs.org>) no computador da lanchonete, se ainda não tiver.
2. Nesta pasta, rode:
   ```
   node servidor.js
   ```
3. Vai aparecer um endereço como `http://192.168.0.148:8080`. Abra esse endereço no navegador dos celulares, que precisam estar no **mesmo Wi-Fi**.
4. Usuários: `admin`, `caixa`, `garcom` e `cozinha`. Eles começam com a senha de teste `123456`. **Antes de usar de verdade, defina as senhas:** com o servidor desligado, rode
   ```
   node definir-senhas.js
   ```
   e digite a senha nova de cada usuário (ela não aparece na tela; Enter mantém a atual). Depois também dá para trocar em Cadastros, depois Usuários. Enquanto alguém usar `123456`, a janela do servidor mostra um aviso.
5. O cardápio da Deus Proverá já vem cadastrado.

Para começar do zero, desligue o servidor e apague o arquivo `dados-rede.json`.

> Se o celular não abrir o endereço, o firewall do Windows pode estar bloqueando a porta 8080.
> Na cozinha, toque na tela uma vez depois de entrar. Os celulares só liberam o aviso sonoro depois de um toque.

---

## Instalação (gratuita)

### 1. Supabase: banco de dados e login

1. Entre em <https://supabase.com> e crie uma conta. Dá para entrar com o GitHub.
2. Clique em **New project**:
   - Nome: `deus-provera`
   - Região: **South America (São Paulo)**
   - Crie uma senha do banco e guarde. O sistema não usa essa senha, mas o Supabase pede.
3. Espere o projeto ficar pronto, cerca de 2 minutos.
4. No menu da esquerda, abra **SQL Editor**, depois **New query**. Cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**. Deve aparecer "Success".
5. No menu, abra **Authentication**, depois **Sign In / Providers**, depois **Email**:
   - **Confirm email:** DESLIGADO. Isso é obrigatório, porque os usuários não têm e-mail de verdade.
   - **Allow new users to sign up:** LIGADO. O sistema precisa disso para o administrador criar funcionários. Quem se cadastrar por fora fica sem perfil e não acessa nada.
   - Clique em **Save**.
6. Abra **Project Settings**, depois **API** (ou o botão **Connect**) e copie:
   - **Project URL**, algo como `https://abcd1234.supabase.co`
   - **anon public key** ou **publishable key**. Essa chave é pública e pode ficar no site, porque quem protege os dados são as regras do banco.
7. Cole os dois em `js/config.js`:
   ```js
   SUPABASE_URL: 'https://abcd1234.supabase.co',
   SUPABASE_KEY: 'eyJhbGciOi...',
   ```

### 2. GitHub Pages: publicar o site

1. Crie uma conta em <https://github.com>.
2. Crie um repositório novo, por exemplo `deus-provera`. Ele pode ser **Public**, porque o plano grátis do Pages exige repositório público.
3. Envie todos os arquivos desta pasta. O jeito mais fácil é **Add file**, depois **Upload files**, arrastar tudo e clicar em **Commit**.
4. Abra **Settings**, depois **Pages**:
   - Em **Source**, escolha **Deploy from a branch**.
   - Em **Branch**, escolha `main` e a pasta `/ (root)`. Clique em **Save**.
5. Em 1 ou 2 minutos o site fica no ar em `https://SEU-USUARIO.github.io/deus-provera/`.

> Também funciona no **Cloudflare Pages**, que é grátis e permite uso comercial: basta ligar ao mesmo repositório.

### 3. Primeiro acesso

1. Abra o site. Vai aparecer **Primeiro acesso**. Crie o administrador com seu nome, usuário e senha.
2. Entre em **Cadastros**, depois **Usuários**, e crie um usuário para cada funcionário, escolhendo o perfil de cada um.
3. Em **Produtos**, cadastre o cardápio com fotos e opções. Se quiser, use **Sistema**, depois **Carregar dados de demonstração**, para testar antes.
4. Antes de começar a vender de verdade: **Sistema**, depois **Apagar comandas e caixas de teste**.

### 4. Instalar no celular

- **Android (Chrome):** abra o site, toque no menu ⋮ e depois em **Instalar app** ou **Adicionar à tela inicial**.
- **iPhone (Safari):** abra o site, toque em Compartilhar e depois em **Adicionar à Tela de Início**.

---

## Dia a dia

1. **Caixa:** abre o caixa informando o troco que já está na gaveta.
2. **Garçom:** em **Comandas**, toca em **Nova comanda**, toca nos produtos (o "+" vermelho), escolhe as opções e toca em **Continuar**. Na tela seguinte escolhe **Comanda avulsa** ou **Delivery** e escreve o **nome do cliente** (obrigatório). Depois toca em **Enviar para a cozinha**. Para achar um produto rápido, use a **lupa** no alto da lista; a aba **Todos** mostra o cardápio inteiro. O acarajé já vem marcado **Sem pimenta**.
3. **Cozinha:** o pedido aparece na fila com um aviso sonoro. Toca em **Começar a fazer** e depois em **Está pronto**.
4. **Garçom:** em **Comandas**, toca em **Entregue** quando levar à mesa.
5. **Caixa:** na tela **Caixa** vê todas as comandas abertas com os itens. Pode pôr mais itens (**+ Item**) ou tocar em **Receber**. Para juntar várias comandas (a mesa toda, por exemplo), toca no **círculo** de cada uma e depois em **Receber juntas**. Escolhe a forma de pagamento; em dinheiro, os botões de nota já mostram o troco.
6. Quem paga no balcão na hora: o caixa usa **Enviar e receber agora** no fim do pedido.
7. No fim do dia, o caixa toca em **Fechar** e faz a **conferência** (veja abaixo). Para o dinheiro, pode escrever o valor da gaveta direto ou abrir **Contar notas e moedas** e só pôr quantas tem de cada nota e moeda: o sistema soma e mostra se sobrou ou faltou. O botão de **calculadora** ao lado do Fechar faz essa contagem a qualquer hora.
8. **Reajuste de preço:** em Cadastros, depois Produtos, cada produto pode ter um *preço novo* e uma *data*. No dia marcado o preço muda sozinho em todos os aparelhos. O quadro **Reajuste agendado**, no alto da lista, mostra o que vai mudar e tem **Aplicar agora** (para adiantar) e **Desmarcar**. Já está agendado o reajuste do acarajé para 01/01/2027.

O botão de **sol/lua** no topo troca entre modo claro e escuro.

Item lançado depois que a cozinha já começou aparece como **novo**. Se o pedido já estava pronto, ele volta para a fila. Recebeu errado? Na tela do Caixa, em **Recebidas neste caixa**, toque em **Cancelar** ao lado da venda: a comanda volta para as abertas (se foi recebida junto com outras, todas voltam). Excluiu uma comanda por engano? Ela aparece em **Excluídas hoje**; abra e toque em **Voltar comanda**.

---

## Segurança

- **Rede interna:** o servidor só entrega os arquivos do app. O arquivo de dados, o código do servidor, este LEIAME e o banco nunca saem por ele. Senhas ficam guardadas embaralhadas (scrypt), a sessão vence em 7 dias, e 8 senhas erradas seguidas bloqueiam o aparelho por 15 minutos. Garçom e cozinha não recebem pagamento, não mexem no caixa, nos preços nem em comanda já paga, e o servidor recusa mesmo se alguém tentar por fora do app.
- **Publicado (GitHub Pages + Supabase):** quem protege os dados é o banco (regras do `supabase/schema.sql`). Rode o arquivo inteiro de novo sempre que ele mudar. Logo depois de rodar pela primeira vez, **crie o administrador** (Primeiro acesso), porque o primeiro cadastro vira administrador. O site pede para os buscadores não mostrarem nada (`robots.txt`).
- **Nunca envie para o GitHub** o arquivo `dados-rede.json` nem a pasta `uploads/` (o `.gitignore` já impede quando se usa o git). No envio pelo navegador (Upload files), não arraste esses dois.
- Endereço que não existe mostra a página `404.html`.

## Limites conhecidos

- **Edição ao mesmo tempo:** se duas pessoas editarem a **mesma comanda no mesmo instante**, vale a última alteração.
- **Cancelar baixa:** só é possível enquanto o caixa daquela venda estiver aberto.
- **Impressão:** depende de o celular ter uma impressora configurada. Impressora térmica Bluetooth costuma precisar do app do fabricante. Se não der, use **WhatsApp** ou **Copiar**.
- **Plano grátis do Supabase:** o projeto **pausa depois de 7 dias sem nenhum acesso**. Para reativar, basta entrar no painel do Supabase e clicar em **Restore**. Com uso diário isso não acontece.

## Arquivos

```
index.html              página
css/app.css             visual
js/config.js            nome da lanchonete e chaves do Supabase
js/db.js                acesso aos dados (nuvem ou demonstração)
js/app.js               telas
supabase/schema.sql     banco de dados (rodar uma vez no Supabase)
sw.js, manifest.webmanifest, icons/   instalar como app
img/                    imagens dos produtos de demonstração
```

## Versão PC / notebook

Num computador ou notebook aparece no alto o botão **Mobile / PC**.

- **PC:** menu do lado esquerdo e telas largas. Em **Nova comanda**, o cardápio fica à esquerda e o pedido à direita: clica nos produtos, escreve o nome e envia, tudo na mesma tela.
- **Mobile:** o sistema fica com cara de celular, no meio da tela.

A escolha fica guardada naquele computador. No celular o botão não aparece: lá é sempre a versão Mobile.

## Favoritos (itens já montados)

- Na **Nova comanda** a primeira aba é **Favoritos**: itens que já vêm montados (ex.: Acarajé no prato, sem pimenta). Um toque e já entra no pedido.
- Depois que o item está no pedido, o **+** do card vira **− quantidade +**, para tirar ou pôr mais sem confusão.
- Para criar: em **Montar item**, escolha as opções e toque em **Salvar como favorito** (Administrador e Caixa). Ou vá em **Cadastros > Favoritos > Novo favorito**.
- Em **Cadastros > Favoritos** dá para mudar a ordem (setas) e apagar.
- Na nuvem (Supabase), rode de novo o `supabase/schema.sql` se a tabela `favoritos` ainda não existir.

## Tempo de espera das comandas

- Cada comanda mostra há quanto tempo está esperando. Com **20 minutos** aparece **Entrando em atraso** (amarelo), com **30 minutos** **Atrasado** (laranja) e com **1 hora** **Urgente** (vermelho, piscando de leve).
- O tempo só conta com o **caixa aberto**. Comanda lançada antes de abrir o caixa mostra *Conta quando abrir o caixa* e começa a contar na hora em que o caixa abre.
- Na cozinha, o pedido pronto mostra quanto tempo levou.

## Aviso de comanda nova no caixa

- Quando um garçom lança uma comanda pelo celular, o caixa ouve um **plim** e aparece o aviso *Nova comanda*.
- O navegador só libera o som depois do **primeiro toque** na tela. Por isso, ao abrir o sistema no caixa, toque em qualquer lugar uma vez.

## Conferência do caixa

- Ao **Fechar** o caixa, o sistema mostra quanto deveria ter em **dinheiro na gaveta**, **Pix**, **Crédito** e **Débito**. Ponha quanto conferiu de cada um e ele diz se **Confere**, se está **Sobrando** ou **Faltando**.
- Não deu tempo? Deixe em branco e confira depois: em **Caixas anteriores**, abra o caixa e toque em **Conferir agora** (ou **Refazer conferência**). A lista mostra *falta conferir*, *conferido* ou *com diferença*.
- Ao abrir ou fechar o caixa, comandas **já pagas** que ainda estavam na cozinha saem da fila sozinhas.

## Mexer num caixa já fechado

Em **Caixa > Caixas anteriores**, toque no caixa:

- **Vendas deste caixa**: cada venda tem **Editar**. Dá para trocar a forma de pagamento (os botões *Tudo no Pix*, *Tudo no Dinheiro*... resolvem num toque), dividir entre formas, mudar o desconto ou **Desfazer venda** (a comanda volta para as abertas). O resumo e a conferência se refazem sozinhos.
- **Editar caixa**: troco inicial e observação.
- **Reabrir caixa**: volta a receber vendas (só se não tiver outro aberto). A conferência é apagada e se faz de novo ao fechar.
- **Gravar caixa**: trava tudo. Ninguém muda mais as vendas nem a conferência. Só o **Administrador** pode **Desgravar**.
- **Excluir caixa** (só Administrador, e só se não estiver gravado): apaga o caixa **e as vendas dele**, de vez. Serve para limpar os testes.
- No caixa aberto, a lista **Recebidas neste caixa** também tem **Editar**.

## Resumo de vendas

A tela **Relatórios** abre no **fim de semana** (sábado e domingo), que é quando a lanchonete funciona. Mostra:

- Faturamento, vendas, valor médio e itens vendidos, com a comparação com o fim de semana anterior (▲ subiu, ▼ caiu).
- **Sábado e domingo** lado a lado. Se vendeu em dia de semana, aparece separado embaixo.
- **Últimos fins de semana**: as 8 últimas semanas em colunas, para ver se está crescendo.
- **Movimento por hora**: em que hora chegam mais comandas (bom para saber quando reforçar a equipe).
- Formas de pagamento, mesa e balcão × delivery e os mais vendidos.

Outros períodos: fim de semana passado, últimos 4 fins de semana, este mês, hoje ou datas escolhidas.

## Vários garçons ao mesmo tempo

- Testado com 4 garçons, caixa e cozinha mexendo juntos (até na mesma comanda): nenhum item se perde e nenhum número de comanda se repete. Se duas pessoas salvam a mesma comanda no mesmo instante, o sistema refaz sozinho a de quem chegou depois.
- Na nuvem (Supabase), rode de novo o `supabase/schema.sql` para criar as colunas `versao`, `conferencia`, `gravado_em` e `gravado_por` (já foi feito no projeto atual).
