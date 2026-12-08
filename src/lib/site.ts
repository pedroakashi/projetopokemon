// Site publicado (Vercel) = só leitura: lê data/catalogo.db, que vai junto com o
// código (gerado por `npm run site:db`). A área privada só funciona no computador.
export const READ_ONLY = !!process.env.VERCEL;
