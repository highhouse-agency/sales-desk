// Presentation aliases keep training records and their immutable attribution intact.
// Applied afresh for server rendering and every browser filter or drawer context.
export function presentationData(rd) {
  if (rd.meta.mode !== 'training') return rd;
  const neutral = value => String(value).replace(/\bAndie(?: Wilber| W)?\b/gi, 'Desk support');
  const displayFields = new Set(['name', 'owner', 'logged_by', 'next_step', 'question', 'summary', 'description', 'headline', 'attention', 'limitations']);
  const copy = (value, field = '') => {
    if (typeof value === 'string') return displayFields.has(field) ? neutral(value) : value;
    if (Array.isArray(value)) return value.map(v => copy(v, field));
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k,v]) => [k, copy(v, k)]));
    return value;
  };
  const view = copy(rd);
  view.entities.buyers = rd.entities.buyers.map(b => ({ ...copy(b),
    name: /^Andie(?: W| Wilber)?$/i.test(b.name || '') ? 'Training buyer' : neutral(b.name),
    owner: /^Andie(?: Wilber)?$/i.test(b.owner || '') ? '__review' : b.owner,
  }));
  return view;
}
