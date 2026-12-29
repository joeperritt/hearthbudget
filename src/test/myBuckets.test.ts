import { describe, expect, it } from 'vitest';
import { bucketPerson, buildBucketGroups, listForHome, shownIds } from '@/lib/myBuckets';
import { givingTotals, isOwnNameApproval, prefillBucketName, splitError } from '@/lib/giving';

const c = (id: string, name: string, budgeted: number) => ({ id, name, budgeted });
const categories = [c('j-eating', 'J-EO', 150), c('car-gas', 'Car/Gas', 200), c('k-eating', 'K-EO', 150), c('j-misc', 'J-Misc', 300), c('groceries', 'Groceries', 800),
  c('k-misc', 'K-Misc', 250), c('k-selfcare', 'K-SC', 150), c('household', 'Household', 100), c('kids', 'Kids', 700), c('dates', 'Dates', 450), c('dog', 'Dog', 75),
  c('gifts', 'Gifts', 100), c('random', 'Random', 200), c('hosting-gifts', 'Tithe Misc - Hosting, etc.', 500), c('tithe-misc---donations-1780500901900', 'Tithe Misc - Donations', 500)];
const fixed = [c('mortgage', 'Mortgage', 3560.8), c('nuuly', 'Nuuly', 104.86), c('water', 'Water', 150)];
const spent = { 'j-misc': 120.5, 'j-eating': 175, groceries: 800, mortgage: 3560.8, nuuly: 104.86, 'car-gas': 200, 'k-misc': -20 };
const adjustments = { 'j-misc': 50, groceries: -50 };
const build = (person: 'joe' | 'katie', showOther = false) => buildBucketGroups({ person, showOther, categories, fixed, spent, adjustments });

describe('My Buckets', () => {
  it('matches the login by first name', () => {
    expect(bucketPerson('Katie')).toBe('katie');
    expect(bucketPerson('Joe Perritt')).toBe('joe');
  });
  it('Joe sees his buckets, Household and Misc Giving', () => {
    const g = build('joe');
    expect(g.map(x => x.title)).toEqual(["Joe's buckets", 'Household', 'Misc Giving']);
    expect(g[0].rows.map(r => [r.name, r.remaining])).toEqual([['J-Misc', 229.5], ['J-EO', -25]]);
    expect(g[0].total).toBe(204.5);
    expect(g[1].rows.map(r => r.name)).toEqual(['Groceries', 'Household', 'Kids', 'Dates', 'Dog', 'Gifts', 'Random', 'Car/Gas']);
    expect(g.map(x => x.label)).toEqual(['Joe', 'Household', 'Misc Giving']);
    expect(g[1].rows[0].remaining).toBe(-50); // transfer out counts, and $0 rows are never hidden here
    expect(g[2].rows.map(r => r.name)).toEqual(['Tithe Misc - Donations', 'Tithe Misc - Hosting, etc.']);
  });
  it('Katie sees her buckets with Nuuly as a fixed item, refunds add back', () => {
    const g = build('katie');
    expect(g.map(x => x.title)).toEqual(["Katie's buckets", 'Household', 'Misc Giving']);
    expect(g[0].rows.map(r => [r.name, r.kind, r.remaining])).toEqual([['K-Misc', 'variable', 270], ['K-SC', 'variable', 150], ['K-EO', 'variable', 150], ['Nuuly', 'fixed', 0]]);
    expect(g[0].total).toBe(570);
  });
  it('the toggle adds the other person right after your own', () => {
    expect(build('joe', true).map(x => x.key)).toEqual(['joe', 'katie', 'household', 'giving']);
    expect(build('katie', true).map(x => x.key)).toEqual(['katie', 'joe', 'household', 'giving']);
  });
  it("Joe's Variable and Fixed lists skip bucket rows and rows with exactly $0.00 left", () => {
    const shown = shownIds(build('joe'));
    expect(listForHome(categories, 'variable', shown, spent, adjustments).map(x => x.id)).toEqual(['k-eating', 'k-misc', 'k-selfcare']); // Car/Gas is in Household
    expect(listForHome(fixed, 'fixed', shown, spent, adjustments).map(x => x.id)).toEqual(['nuuly', 'water'].filter(id => id !== 'nuuly')); // mortgage and Nuuly fully paid
    const withKatie = shownIds(build('joe', true));
    expect(listForHome(categories, 'variable', withKatie, spent, adjustments)).toEqual([]);
    expect(listForHome([c('over', 'Over', 10)], 'fixed', withKatie, { over: 12 }, {})).toHaveLength(1); // over budget stays
  });
});

describe('Misc. Hosting bucket', () => {
  const name = 'Misc. Hosting, ETC See notes';
  const e = (p: object) => ({ id: Math.random().toString(), gift_date: '2026-03-01', type: 'Generosity - see notes', recipient: name, amount: 800, notes: null, ...p });
  it('yearly totals show one line for the combined name', () => {
    const t = givingTotals([e({}), e({ gift_date: '2026-01-01', amount: 700 }), e({ gift_date: '2026-12-01', amount: 500 })], 2026);
    expect(t.recipients).toEqual([[name, 2000]]);
  });
  it('comes pre-filled once the name has been used, and other buckets do not', () => {
    const rows = [e({}), e({ unassigned: true, recipient: 'Called giving (church or nonprofit)' })];
    expect(prefillBucketName(rows, name)).toBe(name);
    expect(prefillBucketName(rows, 'Called giving (church or nonprofit)')).toBe('');
  });
  it('approving under its own name allows a higher amount; splits keep the limit', () => {
    expect(isOwnNameApproval([{ recipient: name }], name)).toBe(true);
    expect(splitError(500, [{ recipient: name, amount: 800 }], name)).toBeNull();
    expect(splitError(500, [{ recipient: 'Someone', amount: 800 }], name)).not.toBeNull();
    expect(splitError(500, [{ recipient: name, amount: 400 }, { recipient: 'B', amount: 200 }], name)).not.toBeNull();
  });
});

describe('tile fill and fixed line', () => {
  it('a tile is full at the start of the month, drains as money is spent, and is empty at $0 or over', async () => {
    const { fillPct } = await import('@/lib/myBuckets');
    expect(fillPct({ budget: 200, remaining: 200 })).toBe(1);
    expect(fillPct({ budget: 200, remaining: 50 })).toBe(0.25);
    expect(fillPct({ budget: 200, remaining: 0 })).toBe(0);
    expect(fillPct({ budget: 200, remaining: -10 })).toBe(0);
  });
  it("a group's ring shows the share of its budget that is left, and is empty when the group is over", async () => {
    const { groupFillPct } = await import('@/lib/myBuckets');
    const row = (budget: number, remaining: number) => ({ id: 'x', name: 'x', kind: 'variable' as const, budget, spent: budget - remaining, remaining });
    expect(groupFillPct({ rows: [row(300, 300), row(100, 100)], total: 400 })).toBe(1);
    expect(groupFillPct({ rows: [row(300, 50), row(100, 50)], total: 100 })).toBe(0.25);
    // One bucket far over outweighs the other: the group is over, so the ring is empty.
    expect(groupFillPct({ rows: [row(100, -2021), row(200, 150)], total: -1871 })).toBe(0);
    expect(groupFillPct({ rows: [row(100, 0)], total: 0 })).toBe(0);
  });
  it('fixed line totals what is left to pay and leaves out bills at $0.00', async () => {
    const { buildFixedGroup } = await import('@/lib/myBuckets');
    const g = buildFixedGroup([{ id: 'a', name: 'Mortgage', budgeted: 2000 }, { id: 'b', name: 'Power', budgeted: 150 }, { id: 'c', name: 'Water', budgeted: 60 }], { a: 2000, c: 20 }, {});
    expect(g.rows.map(r => r.name)).toEqual(['Power', 'Water']);
    expect(g.total).toBe(190);
  });
});
