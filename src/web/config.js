// Configuración pública de la página. Aquí NO van llaves secretas:
// la llave secreta de Bold vive solo en los "secrets" de Supabase.
// La "anon key" de Supabase es pública por diseño (la base de datos está
// cerrada con reglas RLS; solo las funciones del servidor pueden escribir).

export const SUPABASE_URL = 'https://yjwvfshadytcfefumbtr.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_UgqX96zUHnlKZ_LRklfeEA_Nbt0Ot3G'; // pública por diseño

// Precio: se cobra en pesos. El valor real lo decide el servidor (create-order).
export const PRICE = { cop: 9900, usd: 2.5 }; // el cobro real lo decide el servidor (secreto PRICE_COP)

// Historias que se ven gratis antes de pagar.
export const FREE_SLIDES = 4;

/** Sin Supabase configurado, en el computador se puede probar con un pago simulado. */
export const DEMO_PAYMENTS =
  !SUPABASE_URL && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(globalThis.location?.hostname || '');
