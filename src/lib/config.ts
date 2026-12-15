/**
 * Configuração central do produto.
 * Para trocar o nome, o domínio ou o preço, mude só este arquivo.
 */
export const APP = {
  name: "CardápioZap",
  /** Domínio usado nos links mostrados ao dono (ex.: cardapiozap.app/lanche-do-ze). */
  domain: "cardapiozap.app",
  tagline: "Seu cardápio no WhatsApp, sem pagar comissão.",
  supportWhatsapp: "",
  /** Cor padrão quando o restaurante ainda não escolheu a dele. */
  defaultColor: "#16a34a",
  locale: "pt-BR",
  currency: "BRL",
  defaultTimezone: "America/Sao_Paulo",
} as const;

export const PLAN = {
  priceCents: 3990,
  trialDays: 14,
  /** Dias de tolerância depois do vencimento antes de suspender. */
  graceDays: 3,
  competitorFromCents: 9990,
} as const;

export const LIMITS = {
  /** Importações de cardápio por foto, por restaurante, por dia (Fase 2). */
  aiImportsPerDay: 5,
  maxItemsPerOrder: 50,
  maxQuantityPerItem: 99,
  maxTables: 100,
  imageMaxWidth: 1200,
  imageMaxSizeMB: 0.4,
} as const;

/**
 * Slugs que não podem ser usados por restaurantes porque colidem
 * com rotas do sistema.
 */
export const RESERVED_SLUGS = new Set([
  "admin", "api", "app", "auth", "blog", "contato", "entrar", "login", "logout",
  "painel", "planos", "precos", "privacidade", "sair", "suporte", "termos",
  "static", "_next", "favicon.ico", "robots.txt", "sitemap.xml", "demo",
  "www", "ajuda", "faq", "sobre", "cadastro",
]);
