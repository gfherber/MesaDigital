# CardápioZap

Cardápio digital com pedido pelo WhatsApp para lanchonetes, pizzarias, açaís e marmitarias.
Cada restaurante ganha um link (`cardapiozap.app/seu-restaurante`) e QR Codes de mesa.
Sem comissão por pedido: só a mensalidade.

> O nome é provisório. Para trocar, edite `src/lib/config.ts` (nome, domínio, preço, limites).

## O que já funciona (Fase 1)

- Página pública `/[slug]`: busca, categorias, opções (tamanho, adicionais), carrinho, entrega com taxa por bairro, retirada ou mesa (`?mesa=5`), aberto/fechado pelo horário, pedido mínimo.
- O pedido é recalculado no servidor (o navegador só manda IDs e quantidades), salvo no banco e enviado pelo link `wa.me` com a mensagem pronta.
- `/entrar`: login por link mágico ou pelo código de 6 dígitos do e-mail.
- `/painel`: onboarding em 5 passos, pedidos do dia e métricas da semana, editor do cardápio (arrastar pra ordenar, esgotado com um toque, foto comprimida no celular), bairros e taxas, horários, QR Codes de mesa em PDF.
- SEO: metadados, Open Graph com imagem gerada por restaurante, `sitemap.xml` e `robots.txt`.
- Segurança: RLS em todas as tabelas, chaves só em variáveis de ambiente, validação com Zod no servidor.

## Stack

Next.js 16 (App Router, TypeScript, Tailwind 4), Supabase (Postgres, Auth, Storage), Vercel.
Fases seguintes: Gemini (importar cardápio por foto) e Mercado Pago (assinatura).

## Estrutura

```
src/app/[slug]/        cardápio público + action que grava o pedido
src/app/painel/        painel do dono (páginas e server actions em _actions/)
src/app/entrar/        login
src/lib/order/         cálculo do total, mensagem do WhatsApp, validação do checkout
src/lib/config.ts      nome do produto, preço, limites
supabase/migrations/   schema, RLS, storage e funções
supabase/seed.sql      "Lanchonete Exemplo"
supabase/templates/    e-mail de login em português
supabase/tests/        testes de RLS (SQL)
tests/                 testes unitários (Vitest)
```

## Rodar localmente

Pré-requisitos: Node 22+, Docker (para o Supabase local).

```bash
npm install
```

```bash
npx supabase start
```

Esse comando sobe Postgres, Auth e Storage no Docker, aplica as migrations e o `seed.sql`.
No fim ele mostra a URL da API e as chaves. Copie o `.env.example`:

```bash
cp .env.example .env.local
```

Preencha no `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL` = `http://127.0.0.1:54321`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = a chave "Publishable" mostrada pelo `supabase start`
- `SUPABASE_SECRET_KEY` = a chave "Secret"

```bash
npm run dev
```

- Cardápio de exemplo: http://localhost:3000/lanchonete-exemplo
- Painel: http://localhost:3000/entrar. Os e-mails de login caem no Mailpit, em http://127.0.0.1:54324.

Para recriar o banco do zero (migrations + seed):

```bash
npx supabase db reset
```

## Testes

```bash
npm test
```

```bash
npm run typecheck && npm run lint && npm run build
```

Testes de RLS e das funções do banco (precisam de um Postgres local; o script cria o banco `czap_test`):

```bash
PGHOST=127.0.0.1 PGPORT=54322 PGUSER=postgres PGPASSWORD=postgres supabase/tests/run.sh
```

## Deploy

### 1. Supabase (grátis)

1. Crie o projeto em https://supabase.com/dashboard → **New project**. Região: **South America (São Paulo)**. Guarde a senha do banco.
2. Aplique o schema a partir do seu computador:
   ```bash
   npx supabase login
   ```
   ```bash
   npx supabase link --project-ref SEU_PROJECT_REF
   ```
   ```bash
   npx supabase db push
   ```
   O `project-ref` é o trecho `abcd` de `https://abcd.supabase.co`.
3. (Opcional) Para ter a Lanchonete Exemplo em produção: **SQL Editor** → cole o conteúdo de `supabase/seed.sql` → **Run**.
4. **Authentication → URL Configuration**:
   - Site URL: `https://SEU-DOMINIO` (ex.: o endereço da Vercel)
   - Redirect URLs: `https://SEU-DOMINIO/auth/callback`. Para os previews da Vercel, adicione também `https://*-SEU-USUARIO.vercel.app/auth/callback`.
5. **Authentication → Emails → Magic Link**: assunto `Seu acesso ao CardápioZap`, corpo = conteúdo de `supabase/templates/magic_link.html`. Repita em **Confirm signup**.
6. **Project Settings → API Keys**: copie a Publishable key e a Secret key.

Atenção: no plano grátis o projeto é pausado depois de 7 dias sem uso. Ele volta pelo painel.

### 2. Vercel

1. https://vercel.com/new → importe o repositório do GitHub.
2. Em **Environment Variables**, cadastre as variáveis do `.env.example`:
   `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `ADMIN_EMAILS`.
3. **Deploy**. Cada branch enviada ao GitHub gera um preview automático.

O plano Hobby da Vercel é só para uso não comercial. Quando houver clientes pagando, mude para o Pro (US$ 20/mês).

### 3. Domínio próprio

Vercel → projeto → **Settings → Domains** → adicione o domínio e siga as instruções de DNS.
Depois atualize `NEXT_PUBLIC_SITE_URL` e as URLs do passo 1.4.

## Segurança

- RLS ativo em todas as tabelas: o dono só lê e edita o próprio restaurante; o público só lê cardápios publicados.
- Pedidos são gravados pelo servidor depois de recalcular os preços. O público não tem permissão de escrita.
- Fotos ficam no bucket `media`, numa pasta por restaurante; só o dono grava na própria pasta.
- Nunca faça commit do `.env.local`. A `SUPABASE_SECRET_KEY` só existe no servidor.
