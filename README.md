# CardápioZap

Cardápio digital com pedido pelo WhatsApp, feito para lanchonete pequena que não quer pagar comissão de aplicativo de delivery.

O restaurante ganha um link (`/nome-do-restaurante`) e QR Codes para as mesas. O cliente monta o pedido no celular e ele chega pronto no WhatsApp do dono, já com itens, adicionais, endereço e total. O dono cuida de tudo pelo painel, também pelo celular.

Muita lanchonete pequena ainda anota pedido à mão no WhatsApp ou paga comissão por pedido nos aplicativos. Os cardápios digitais que existem custam perto de R$ 100 por mês, o que pesa pra quem vende pouco.

## O que dá pra fazer

Do lado do cliente:

- ver o cardápio por categoria, buscar item e escolher tamanho e adicionais
- pedir para entrega (taxa por bairro, endereço preenchido pelo CEP), retirada ou mesa (`?mesa=5`)
- ver se o restaurante está aberto, de acordo com o horário cadastrado

Do lado do dono:

- entrar com link mágico ou código enviado por e-mail
- montar o cardápio, reordenar arrastando e marcar item esgotado com um toque
- cadastrar bairros e taxas, horários e pedido mínimo
- acompanhar os pedidos do dia e um resumo da semana
- gerar um PDF com os QR Codes das mesas

## Stack

Next.js 16 (App Router) com TypeScript e Tailwind, Supabase (Postgres, Auth e Storage), Zod para validação e Vitest nos testes. O deploy é na Vercel.

O pedido não usa API paga do WhatsApp: o site abre um link `wa.me` com a mensagem pronta.

## Decisões que tomei

**Preço calculado no servidor.** O navegador só manda os IDs dos itens e as quantidades. O servidor busca os preços no banco, recalcula o total e só então grava o pedido, então ninguém consegue mudar o valor editando a requisição.

**Row Level Security em todas as tabelas.** Cada restaurante só enxerga e altera os próprios dados, e o público só lê cardápios publicados. Isso fica no banco, não depende do código da aplicação lembrar de filtrar. Tem testes em SQL para essas regras em `supabase/tests`.

**Pensado para celular primeiro.** O dono usa o painel no celular, então as fotos são comprimidas antes do upload e os formulários formatam telefone e CEP enquanto a pessoa digita.

## Estrutura

```
src/app/[slug]/        cardápio público e gravação do pedido
src/app/painel/        painel do restaurante
src/app/entrar/        login
src/lib/order/         cálculo do total, mensagem do WhatsApp, validação
supabase/migrations/   tabelas, políticas de RLS, storage e funções
supabase/seed.sql      restaurante de exemplo
tests/                 testes unitários
```

## Rodando na sua máquina

Precisa de Node 22+ e Docker.

```bash
npm install
npx supabase start
cp .env.example .env.local
```

O `supabase start` sobe o banco local e mostra a URL e as chaves. Coloque no `.env.local` a URL (`http://127.0.0.1:54321`), a chave publishable e a secret. Depois:

```bash
npm run dev
```

O cardápio de exemplo fica em http://localhost:3000/lanchonete-exemplo e o painel em http://localhost:3000/entrar. Os e-mails de login aparecem no Mailpit, em http://127.0.0.1:54324.

Testes:

```bash
npm test
npm run typecheck && npm run lint
```

## Próximos passos

- importar o cardápio a partir de uma foto do cardápio de papel, usando a API do Gemini
- assinatura mensal pelo Mercado Pago
- página de vendas
