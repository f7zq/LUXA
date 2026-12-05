// Where one Supabase project lives, and the two calls the scripts make against it.
// Every value comes from the environment: no key, token or project reference is stored in this file.
const need = (name) => {
  const v = process.env[name];
  if (!v || !v.trim()) throw new Error('set ' + name + ' in the environment before running this');
  return v.trim();
};

/** The project reference, or empty when only a full URL was given. */
export const REF = (process.env.SUPABASE_REF || '').trim();
export const SUPABASE_URL = (process.env.SUPABASE_URL || (REF ? `https://${REF}.supabase.co` : '')).replace(/\/+$/, '');
if (!SUPABASE_URL) throw new Error('set SUPABASE_URL or SUPABASE_REF in the environment before running this');

/** Management API call: mg('POST', '/database/query', { query }). Needs SUPABASE_ACCESS_TOKEN. */
export const mg = (method, path, body) => fetch('https://api.supabase.com/v1/projects/' + (REF || need('SUPABASE_REF')) + path, {
  method,
  headers: { Authorization: 'Bearer ' + need('SUPABASE_ACCESS_TOKEN'), 'User-Agent': 'luxa', 'content-type': 'application/json' },
  body: body ? JSON.stringify(body) : undefined,
});

/** The project's anon and service keys, for the scripts that sign in or act as the service. */
export async function stagingKeys() {
  return { anon: need('SUPABASE_ANON_KEY'), service: need('SUPABASE_SERVICE_ROLE_KEY') };
}
