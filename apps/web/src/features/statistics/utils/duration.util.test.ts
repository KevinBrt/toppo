import { describe, expect, it } from 'vitest';
import { formatDuration } from './duration.util.ts';

describe('formatDuration', () => {
  it.each([
    [90, '1.5 minutes'],
    [3600, '1 hour'],
    [9000, '2.5 hours'],
    [86_400, '1 day'],
    [216_000, '2.5 days'],
  ])('reads %i seconds as %s', (seconds, read) => {
    expect(formatDuration('en', seconds)).toBe(read);
  });

  it('speaks the reader’s language', () => {
    expect(formatDuration('fr', 172_800)).toMatch(/^2\sjours$/);
  });
});
