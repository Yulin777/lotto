import { ok, err } from '../result';
import type { Result } from '../result';

describe('Result type', () => {
  it('ok() creates a success result', () => {
    const result = ok(42);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe(42);
    }
  });

  it('err() creates an error result', () => {
    const result = err(new Error('test error'));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toBe('test error');
    }
  });

  it('can narrow types via ok check', () => {
    const result: Result<string, Error> = ok('hello');
    if (result.ok) {
      const value: string = result.data;
      expect(value).toBe('hello');
    }
  });
});
