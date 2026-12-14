import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  clearFormEmailHash,
  dropFormEmailHashUnlessFor,
  hashFormEmail,
  readFormEmailHash,
} from '../../../src/preselection/formEmail';

const DIGEST = 'a'.repeat(64);

describe('hashFormEmail', () => {
  beforeEach(() => {
    clearFormEmailHash();
  });

  it('runs every waiter that joined the digest in flight, hashing once', async () => {
    const hash = vi.fn(async () => DIGEST);
    const first = vi.fn();
    const second = vi.fn();

    expect(hashFormEmail('Two.Kits@Example.com', '1', hash, { keep: () => true, onHashed: first })).toBe(true);
    expect(hashFormEmail('two.kits@example.com', '1', hash, { keep: () => true, onHashed: second })).toBe(true);

    await vi.waitFor(() => expect(first).toHaveBeenCalledTimes(1));
    expect(second).toHaveBeenCalledTimes(1);
    expect(hash).toHaveBeenCalledTimes(1);
    expect(hash).toHaveBeenCalledWith('two.kits@example.com');
    expect(readFormEmailHash('TWO.KITS@example.com', '1')).toBe(DIGEST);
  });

  it('runs only the waiters that still allow the digest when it lands', async () => {
    const allowed = vi.fn();
    const refused = vi.fn();

    hashFormEmail('split.kits@example.com', '1', async () => DIGEST, { keep: () => false, onHashed: refused });
    hashFormEmail('split.kits@example.com', '1', async () => DIGEST, { keep: () => true, onHashed: allowed });

    await vi.waitFor(() => expect(allowed).toHaveBeenCalledTimes(1));
    expect(refused).not.toHaveBeenCalled();
  });

  it('keeps nothing when no waiter allows the digest', async () => {
    const hash = vi.fn(async () => DIGEST);
    const onHashed = vi.fn();

    hashFormEmail('refused@example.com', '1', hash, { keep: () => false, onHashed });
    await vi.waitFor(() => expect(hash).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(onHashed).not.toHaveBeenCalled();
    expect(readFormEmailHash('refused@example.com', '1')).toBeUndefined();
  });

  it('holds a hash for the user it was hashed for only', async () => {
    const hash = vi.fn(async () => DIGEST);
    const onHashed = vi.fn();

    hashFormEmail('one.user@example.com', '1', hash, { keep: () => true, onHashed });
    await vi.waitFor(() => expect(onHashed).toHaveBeenCalled());

    expect(readFormEmailHash('one.user@example.com', '2')).toBeUndefined();
    expect(hashFormEmail('one.user@example.com', '1', hash, { keep: () => true, onHashed })).toBe(false);
    expect(hashFormEmail('one.user@example.com', '2', hash, { keep: () => true, onHashed })).toBe(true);
  });

  it('drops a held hash and the digest in flight when cleared', async () => {
    const onHashed = vi.fn();
    hashFormEmail('cleared@example.com', '1', async () => DIGEST, { keep: () => true, onHashed });
    await vi.waitFor(() => expect(onHashed).toHaveBeenCalledTimes(1));

    hashFormEmail('in.flight@example.com', '1', async () => DIGEST, { keep: () => true, onHashed });
    clearFormEmailHash();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(onHashed).toHaveBeenCalledTimes(1);
    expect(readFormEmailHash('cleared@example.com', '1')).toBeUndefined();
    expect(readFormEmailHash('in.flight@example.com', '1')).toBeUndefined();
  });

  describe('across kit instances', () => {
    const OTHER_DIGEST = 'b'.repeat(64);
    const firstKit = {};
    const secondKit = {};
    const waiter = (onHashed: () => void) => ({ keep: () => true, onHashed });

    it('lets each instance hash for its own shopper at once', async () => {
      const first = vi.fn();
      const second = vi.fn();

      hashFormEmail('first@example.com', '1', async () => DIGEST, waiter(first), firstKit);
      hashFormEmail('second@example.com', '2', async () => OTHER_DIGEST, waiter(second), secondKit);

      await vi.waitFor(() => expect(first).toHaveBeenCalledTimes(1));
      expect(second).toHaveBeenCalledTimes(1);
      expect(readFormEmailHash('first@example.com', '1', firstKit)).toBe(DIGEST);
      expect(readFormEmailHash('second@example.com', '2', secondKit)).toBe(OTHER_DIGEST);
    });

    it("keeps one instance's held and in-flight hash through another's identity change", async () => {
      const held = vi.fn();
      const inFlight = vi.fn();
      hashFormEmail('held@example.com', '1', async () => DIGEST, waiter(held), firstKit);
      await vi.waitFor(() => expect(held).toHaveBeenCalled());
      dropFormEmailHashUnlessFor('2', secondKit);
      expect(readFormEmailHash('held@example.com', '1', firstKit)).toBe(DIGEST);

      hashFormEmail('flight@example.com', '1', async () => OTHER_DIGEST, waiter(inFlight), firstKit);
      dropFormEmailHashUnlessFor('2', secondKit);

      await vi.waitFor(() => expect(inFlight).toHaveBeenCalledTimes(1));
      expect(readFormEmailHash('flight@example.com', '1', firstKit)).toBe(OTHER_DIGEST);
    });
  });
});
