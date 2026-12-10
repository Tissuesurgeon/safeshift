import { describe, expect, it } from 'vitest';
import { detectRules } from '../src/services/detectRules';
import { SEED_NOTES, markedPhrase, stripMarkers } from '../src/services/seedData';

describe('rules engine on seeded notes', () => {
  for (const n of SEED_NOTES) {
    const text = stripMarkers(n.text);
    it(`${n.time} bed ${n.bed} → ${n.expect ?? 'none'}`, () => {
      const hit = detectRules(text);
      if (!n.expect) {
        expect(hit).toBeUndefined();
        return;
      }
      expect(hit?.kind).toBe(n.expect);
      expect(text.includes(hit!.phrase)).toBe(true);
      expect(hit!.phrase.length).toBeLessThanOrEqual(120);
      expect(hit!.phrase).toContain(markedPhrase(n.text)!.split(' ')[0]);
    });
  }
  it('flags a new fall note', () => {
    expect(detectRules('Found Bed 03 on the floor at 05:40, no injury')?.kind).toBe('fall');
  });
  it('ignores ordinary care', () => {
    expect(detectRules('Turned 2-hourly, skin intact. Obs stable.')).toBeUndefined();
  });
});
