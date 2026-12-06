/* One place for gendered copy. A string may hold ⟦masculine|feminine⟧ or ⟦masculine|feminine|neutral⟧.
   The dictionary is resolved once per language and gender, so no screen carries its own variants.
   With no gender chosen the neutral form is used when there is one, otherwise the masculine generic.
   Languages whose copy has no markers pass through unchanged. */
export type Gender = 'female' | 'male' | '';
const MARK = /\u27E6([^|\u27E7]*)\|([^|\u27E7]*)(?:\|([^\u27E7]*))?\u27E7/g;

export function resolveGender<T>(node: T, gender: Gender): T {
  if (typeof node === 'string') {
    return node.replace(MARK, (_m, m: string, f: string, n?: string) => (gender === 'female' ? f : gender === 'male' ? m : (n ?? m))) as T;
  }
  if (Array.isArray(node)) return node.map((x) => resolveGender(x, gender)) as T;
  if (node && typeof node === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) out[k] = resolveGender(v, gender);
    return out as T;
  }
  return node;
}
