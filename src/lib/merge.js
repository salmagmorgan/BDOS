// Three-way merge used when two people save the same collection at the same time.
//
//   base   – what this browser last loaded from the server
//   mine   – what this browser wants to save
//   theirs – what the server holds now (someone else saved in between)
//
// Rules, chosen so that nobody's work is silently lost:
//   • Lists of records with an `id` are merged record by record. A record only one side changed
//     takes that side's version. A record both sides changed is merged field by field, with this
//     browser winning where both touched the same field. An edit beats a delete.
//   • Plain objects (e.g. targets by year) are merged key by key with the same rules.
//   • Anything else (numbers, strings, lists without ids): this browser's value wins.

const json = (v) => JSON.stringify(v);
const same = (a, b) => json(a) === json(b);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isRecordList = (v) => Array.isArray(v) && v.every((r) => isObj(r) && r.id != null);

function mergeObject(base, mine, theirs) {
  base = isObj(base) ? base : {};
  const out = {};
  const keys = new Set([...Object.keys(base), ...Object.keys(mine), ...Object.keys(theirs)]);
  for (const k of keys) {
    const inM = k in mine, inT = k in theirs, inB = k in base;
    const b = base[k], m = mine[k], t = theirs[k];
    if (inM && inT) out[k] = merge3(b, m, t);
    else if (inM && !inT) { if (!inB || !same(b, m)) out[k] = m; }          // they deleted; keep only if I changed it
    else if (!inM && inT) { if (!inB || !same(b, t)) out[k] = t; }          // I deleted; keep only if they changed it
  }
  return out;
}

function mergeRecordLists(base, mine, theirs) {
  const index = (list) => new Map(list.map((r) => [String(r.id), r]));
  const B = index(Array.isArray(base) ? base.filter((r) => isObj(r) && r.id != null) : []);
  const M = index(mine), T = index(theirs);
  const resolve = (id) => {
    const b = B.get(id), m = M.get(id), t = T.get(id);
    if (m && t) {
      if (!b || same(m, b)) return t;
      if (same(t, b)) return m;
      return mergeObject(b, m, t);
    }
    if (m && !t) return b && same(m, b) ? undefined : m;   // they deleted it; keep only if I edited it
    if (!m && t) return b && same(t, b) ? undefined : t;   // I deleted it; keep only if they edited it
    return undefined;
  };
  // Order: follow the server's list, then slot in records only this browser added. New records
  // that this browser put at the top of its list (e.g. the newest activity entries) stay on top.
  const firstOld = mine.findIndex((r) => B.has(String(r.id)) || T.has(String(r.id)));
  const myNew = mine.filter((r) => !B.has(String(r.id)) && !T.has(String(r.id)));
  const top = [], bottom = [];
  myNew.forEach((r) => (firstOld === -1 || mine.indexOf(r) < firstOld ? top : bottom).push(r));
  const out = [...top];
  for (const r of theirs) { const v = resolve(String(r.id)); if (v !== undefined) out.push(v); }
  for (const r of mine) {
    const id = String(r.id);
    if (T.has(id) || myNew.includes(r)) continue;
    const v = resolve(id); if (v !== undefined) out.push(v);   // records they deleted but I edited
  }
  return out.concat(bottom);
}

export function merge3(base, mine, theirs) {
  if (same(mine, theirs)) return theirs;
  if (same(base, theirs)) return mine;
  if (same(base, mine)) return theirs;
  if (Array.isArray(mine) && Array.isArray(theirs) && isRecordList(mine) && isRecordList(theirs)) {
    return mergeRecordLists(base, mine, theirs);
  }
  if (isObj(mine) && isObj(theirs)) return mergeObject(base, mine, theirs);
  return mine;
}
