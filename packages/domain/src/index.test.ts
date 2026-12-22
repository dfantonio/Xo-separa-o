import { describe, expect, it } from 'vitest';
import { DIFFICULTY_POINTS } from './index';

describe('difficulty points', () => {
  it('are all even so both-member split stays exact', () => {
    for (const value of Object.values(DIFFICULTY_POINTS)) {
      expect(value % 2).toBe(0);
    }
  });
});
