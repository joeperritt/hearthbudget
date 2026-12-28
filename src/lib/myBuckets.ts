/** "My Buckets" on the Budget home page: who sees which groups, and each row's amount left. */
export type BucketPerson = 'joe' | 'katie';
export interface BucketSource { id: string; name: string; budgeted: number }
export interface BucketRow { id: string; name: string; kind: 'variable' | 'fixed'; budget: number; spent: number; remaining: number }
export interface BucketGroup { key: 'joe' | 'katie' | 'household' | 'giving'; title: string; label: string; rows: BucketRow[]; total: number }

type Ref = { kind: 'variable' | 'fixed'; id: string; name?: string };
const v = (id: string, name?: string): Ref => ({ kind: 'variable', id, name });
const GROUPS: Record<BucketGroup['key'], { title: string; label: string; refs: Ref[] }> = {
  joe: { title: "Joe's buckets", label: 'Joe', refs: [v('j-misc'), v('j-eating')] },
  katie: { title: "Katie's buckets", label: 'Katie', refs: [v('k-misc'), v('k-selfcare'), v('k-eating'), { kind: 'fixed', id: 'nuuly', name: 'Nuuly' }] },
  household: { title: 'Household', label: 'Household', refs: ['groceries', 'household', 'kids', 'dates', 'dog', 'gifts', 'random', 'car-gas'].map(s => v(s)) },
  giving: { title: 'Misc Giving', label: 'Misc Giving', refs: [v('tithe-misc---donations', 'Tithe Misc - Donations'), v('hosting-gifts')] },
};

const cents = (n: number) => Math.round(n * 100);
/** Amount left, to the cent: budgeted + transfers in/out − spent (spent is already net of refunds). */
export const leftFor = (budgeted: number, adj: number, spent: number) => (cents(budgeted) + cents(adj) - cents(spent)) / 100;

const find = (list: BucketSource[], r: Ref) =>
  list.find(c => c.id === r.id) ??
  list.find(c => c.id.startsWith(`${r.id}-`)) ??
  (r.name ? list.find(c => c.name.trim().toLowerCase() === r.name!.toLowerCase()) : undefined);

export function bucketPerson(displayName: string | null | undefined): BucketPerson {
  return (displayName ?? '').trim().split(/\s+/)[0].toLowerCase() === 'katie' ? 'katie' : 'joe';
}

export function buildBucketGroups(o: {
  person: BucketPerson; showOther: boolean;
  categories: BucketSource[]; fixed: BucketSource[];
  spent: Record<string, number>; adjustments: Record<string, number>;
}): BucketGroup[] {
  const other: BucketPerson = o.person === 'joe' ? 'katie' : 'joe';
  const keys: BucketGroup['key'][] = [o.person, ...(o.showOther ? [other] : []), 'household', 'giving'];
  return keys.map(key => {
    const rows: BucketRow[] = [];
    for (const ref of GROUPS[key].refs) {
      const src = find(ref.kind === 'fixed' ? o.fixed : o.categories, ref);
      if (!src) continue;
      const adj = o.adjustments[src.id] || 0, spent = o.spent[src.id] || 0;
      rows.push({ id: src.id, name: src.name, kind: ref.kind, budget: (cents(src.budgeted) + cents(adj)) / 100, spent, remaining: leftFor(src.budgeted, adj, spent) });
    }
    return { key, title: GROUPS[key].title, label: GROUPS[key].label, rows, total: rows.reduce((t, r) => t + cents(r.remaining), 0) / 100 };
  }).filter(g => g.rows.length > 0);
}

/** Ids already shown in My Buckets, so the Variable and Fixed lists don't repeat them. */
export function shownIds(groups: BucketGroup[]) {
  return new Set(groups.flatMap(g => g.rows.map(r => `${r.kind}:${r.id}`)));
}

/** Variable/Fixed lists on the Budget home page: drop rows shown in My Buckets and rows with exactly $0.00 left. */
export function listForHome<T extends BucketSource>(items: T[], kind: 'variable' | 'fixed', shown: Set<string>, spent: Record<string, number>, adjustments: Record<string, number>): T[] {
  return items.filter(i => !shown.has(`${kind}:${i.id}`) && leftFor(i.budgeted, adjustments[i.id] || 0, spent[i.id] || 0) !== 0);
}
