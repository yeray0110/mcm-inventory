// Public, browser-safe project identifier. Authorization is enforced by Supabase RLS.
const url=import.meta.env.VITE_SUPABASE_URL
const browserKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const project = (url||browserKey)
  ? {url,key:browserKey}
  : {url:"https://dhiwjqthtikaafadsead.supabase.co",key:"sb_publishable_UzX_3kJ7uRBznH2h57MsMg_iOytJmI5"}
if(!project.url || !project.key?.startsWith('sb_publishable_')) {
  throw new Error('Configura la URL de Supabase y una clave publicable sb_publishable_.')
}
