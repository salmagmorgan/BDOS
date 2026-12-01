import { describe, it, expect } from 'vitest';
import { merge3 } from '../../src/lib/merge.js';

const opp = (id, extra = {}) => ({ id, name: `Deal ${id}`, value: 100, stage: 'Submitted', ...extra });

describe('merge3: lists of records', () => {
  it('keeps records both people added', () => {
    const base = [opp('a')];
    const mine = [opp('a'), opp('mine')];
    const theirs = [opp('a'), opp('theirs')];
    expect(merge3(base, mine, theirs).map((r) => r.id).sort()).toEqual(['a', 'mine', 'theirs']);
  });

  it('takes each side\'s edit to different records', () => {
    const base = [opp('a'), opp('b')];
    const mine = [opp('a', { value: 500 }), opp('b')];
    const theirs = [opp('a'), opp('b', { stage: 'Won' })];
    const out = merge3(base, mine, theirs);
    expect(out.find((r) => r.id === 'a').value).toBe(500);
    expect(out.find((r) => r.id === 'b').stage).toBe('Won');
  });

  it('merges different fields of the same record', () => {
    const base = [opp('a')];
    const mine = [opp('a', { value: 900 })];
    const theirs = [opp('a', { owner: 'Hazem Hamdy' })];
    expect(merge3(base, mine, theirs)).toEqual([opp('a', { value: 900, owner: 'Hazem Hamdy' })]);
  });

  it('prefers this browser when both changed the same field', () => {
    const out = merge3([opp('a')], [opp('a', { value: 1 })], [opp('a', { value: 2 })]);
    expect(out[0].value).toBe(1);
  });

  it('applies a delete when the other side did not touch the record', () => {
    const base = [opp('a'), opp('b')];
    expect(merge3(base, [opp('a')], base).map((r) => r.id)).toEqual(['a']);
    expect(merge3(base, base, [opp('b')]).map((r) => r.id)).toEqual(['b']);
  });

  it('keeps a record one side deleted and the other edited', () => {
    const base = [opp('a'), opp('b')];
    const mine = [opp('a')];                             // I deleted b
    const theirs = [opp('a'), opp('b', { value: 7 })];   // they edited b
    expect(merge3(base, mine, theirs).find((r) => r.id === 'b').value).toBe(7);
    // and the mirror case
    expect(merge3(base, theirs, mine).find((r) => r.id === 'b').value).toBe(7);
  });

  it('keeps newest-first lists (activity) newest first', () => {
    const base = [{ id: 'old2', ts: 2 }, { id: 'old1', ts: 1 }];
    const mine = [{ id: 'me', ts: 4 }, ...base];
    const theirs = [{ id: 'them', ts: 3 }, ...base];
    expect(merge3(base, mine, theirs).map((r) => r.id)).toEqual(['me', 'them', 'old2', 'old1']);
  });

  it('does not duplicate records', () => {
    const base = [opp('a')];
    const both = [opp('a'), opp('new')];
    const out = merge3(base, both, both);
    expect(out.map((r) => r.id)).toEqual(['a', 'new']);
  });

  it('treats a missing base (first save) as "everything is new"', () => {
    const out = merge3(null, [opp('a')], [opp('b')]);
    expect(out.map((r) => r.id).sort()).toEqual(['a', 'b']);
  });
});

describe('merge3: objects and scalars', () => {
  it('merges targets by year', () => {
    const base = { 2026: { total: 1 } };
    const mine = { 2026: { total: 5 } };
    const theirs = { 2026: { total: 1 }, 2027: { total: 9 } };
    expect(merge3(base, mine, theirs)).toEqual({ 2026: { total: 5 }, 2027: { total: 9 } });
  });

  it('lets this browser win for plain values', () => {
    expect(merge3(2026, 2027, 2025)).toBe(2027);
    expect(merge3(1000000, 1000000, 2000000)).toBe(2000000);
  });
});
