// ============================================================
//  Configuração do sistema
//  Deixe SUPABASE_URL vazio para usar o MODO DEMONSTRAÇÃO
//  (os dados ficam só neste aparelho, bom para testar).
// ============================================================
export const CONFIG = {
  NOME_LANCHONETE: 'Deus Proverá',

  // Supabase → Project Settings → API (ou "Connect")
  SUPABASE_URL: 'https://ieevqaovnavszxxmlavy.supabase.co',          // ex.: 'https://abcdefgh.supabase.co'
  SUPABASE_KEY: 'sb_publishable_Uk5AZJ88mZbpwyujsZHKiA_B0r72fW5',          // a chave "anon" ou "publishable" (é pública, pode ficar aqui)

  // Domínio usado só por dentro para transformar "usuario" em e-mail no login.
  // Nenhum e-mail é enviado. Não mude depois de criar usuários.
  EMAIL_DOMAIN: 'lanchonete.app',

  // Quantas mesas aparecem para escolher no pedido
  MESAS: 12,
};
