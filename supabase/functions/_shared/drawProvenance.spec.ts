import {
  CORRECTION_AGREEMENT,
  feedIdentity,
  decideDrawSighting,
  describeDifferences,
  sha256Hex,
  type DrawSighting,
  type StoredDraw,
} from './drawProvenance';

const stored: StoredDraw = {
  drawNumber: 3999,
  date: '2026-12-29',
  numbers: [5, 13, 19, 24, 31, 34],
  strongNumber: 5,
};

const sighting = (over: Partial<DrawSighting> = {}): DrawSighting => ({
  drawNumber: 3999,
  date: '2026-12-29',
  numbers: [5, 13, 19, 24, 31, 34],
  strongNumber: 5,
  source: 'pais',
  rawHash: 'abc123',
  ...over,
});

describe('draw provenance decisions (#50)', () => {
  it('writes a draw it has never seen', () => {
    expect(decideDrawSighting(null, sighting(), 1)).toEqual({ kind: 'insert' });
  });

  it('records a second source that agrees, and changes nothing', () => {
    expect(decideDrawSighting(stored, sighting({ source: 'lotto-yashir' }), 2)).toEqual({ kind: 'agree' });
  });

  it('keeps the stored draw when one source contradicts it', () => {
    // The failure this ticket is about: the stored row was written first, matches were
    // computed against it, users were told. One feed disagreeing does not overwrite that.
    const decision = decideDrawSighting(stored, sighting({ numbers: [5, 13, 19, 24, 31, 35] }), 1);
    expect(decision.kind).toBe('disagree');
    expect(decision).toHaveProperty('differences', ['numbers 5,13,19,24,31,34 -> 5,13,19,24,31,35']);
  });

  it('corrects the stored draw when two sources agree on the new values', () => {
    const decision = decideDrawSighting(stored, sighting({ numbers: [5, 13, 19, 24, 31, 35] }), CORRECTION_AGREEMENT);
    expect(decision.kind).toBe('correct');
  });

  it('does not correct on two sightings from the same source', () => {
    // The caller counts distinct sources, so the same feed reporting twice cannot make a
    // correction on its own. This documents the contract the database side must honour.
    expect(decideDrawSighting(stored, sighting(), 1).kind).toBe('agree');
    expect(decideDrawSighting(stored, sighting({ strongNumber: 7 }), 1).kind).toBe('disagree');
  });

  it('names every field that differs, not just the first', () => {
    const differences = describeDifferences(stored, sighting({ numbers: [1, 2, 3, 4, 5, 6], strongNumber: 2, date: '2026-12-30' }));
    expect(differences).toHaveLength(3);
    expect(differences[1]).toBe('strong 5 -> 2');
    expect(differences[2]).toBe('date 2026-12-29 -> 2026-12-30');
  });

  it('treats a reordered set of numbers as different, because the order is the published one', () => {
    expect(decideDrawSighting(stored, sighting({ numbers: [13, 5, 19, 24, 31, 34] }), 1).kind).toBe('disagree');
  });
});

describe('sha256Hex (#50)', () => {
  it('hashes the same bytes to the same value and different bytes to a different one', async () => {
    const a = await sha256Hex('<html>draw 3999</html>');
    expect(a).toBe(await sha256Hex('<html>draw 3999</html>'));
    expect(a).not.toBe(await sha256Hex('<html>draw 3998</html>'));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('feedIdentity (#50 review)', () => {
  it('maps every Pais parse path to one feed', () => {
    // Three labels, one feed: stored as-is they would write two draw_sources rows for the
    // same relay, and those rows would agree with each other and correct a draw alone.
    expect(feedIdentity('relay-results')).toBe('pais');
    expect(feedIdentity('relay-archive')).toBe('pais');
    expect(feedIdentity('relay-showmore')).toBe('pais');
    expect(feedIdentity('pais')).toBe('pais');
  });

  it('keeps the other feeds distinct', () => {
    expect(feedIdentity('lottoyashir')).toBe('lotto-yashir');
    expect(feedIdentity('lotto-yashir')).toBe('lotto-yashir');
    expect(feedIdentity('seed')).toBe('seed');
    expect(feedIdentity('manual')).toBe('manual');
  });

  it('fails closed on a label it does not know', () => {
    expect(feedIdentity('relay-mystery')).toBe('pais');
    expect(() => feedIdentity('some-new-feed')).toThrow(/Unknown feed identity/);
  });
});
