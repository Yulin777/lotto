import {
  captchaEnabled,
  deliverCaptchaToken,
  pendingCaptchaRequestId,
  requestCaptchaToken,
  resetCaptchaState,
  subscribeToCaptchaRequests,
  turnstileSiteKey,
} from './captcha';


describe('captcha seam (#49)', () => {
  const original = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY;

  afterEach(() => {
    if (original === undefined) delete process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY;
    else process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY = original;
    resetCaptchaState();
    jest.useRealTimers();
  });

  it('is inert while no site key is configured', async () => {
    delete process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY;
    expect(captchaEnabled()).toBe(false);
    expect(turnstileSiteKey()).toBe('');
    await expect(requestCaptchaToken()).resolves.toBeNull();
    // Nothing was queued, so the gate never mounts.
    expect(pendingCaptchaRequestId()).toBeNull();
  });

  it('asks the gate for a token once a site key is set', async () => {
    process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY = 'site-key';
    expect(captchaEnabled()).toBe(true);

    const token = requestCaptchaToken();
    const id = pendingCaptchaRequestId();
    expect(id).not.toBeNull();
    deliverCaptchaToken(id as number, 'token-123');

    await expect(token).resolves.toBe('token-123');
    expect(pendingCaptchaRequestId()).toBeNull();
  });

  it('notifies subscribers when a request appears and when it is answered', async () => {
    process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY = 'site-key';
    const seen: (number | null)[] = [];
    const unsubscribe = subscribeToCaptchaRequests(() => seen.push(pendingCaptchaRequestId()));

    const token = requestCaptchaToken();
    expect(seen).toHaveLength(1);
    expect(seen[0]).not.toBeNull();

    deliverCaptchaToken(seen[0] as number, 'token-abc');
    await token;
    expect(seen).toHaveLength(2);
    expect(seen[1]).toBeNull();
    unsubscribe();
  });

  it('gives up without a token when the widget never answers', async () => {
    process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY = 'site-key';
    jest.useFakeTimers();

    const token = requestCaptchaToken();
    jest.advanceTimersByTime(20_000);

    await expect(token).resolves.toBeNull();
    expect(pendingCaptchaRequestId()).toBeNull();
  });

  it('supersedes a pending request rather than leaving it hanging', async () => {
    process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY = 'site-key';

    const first = requestCaptchaToken();
    const second = requestCaptchaToken();
    await expect(first).resolves.toBeNull();

    const id = pendingCaptchaRequestId() as number;
    deliverCaptchaToken(id, 'second-token');
    await expect(second).resolves.toBe('second-token');
  });

  it('ignores a token that belongs to a request nobody is waiting for', async () => {
    process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY = 'site-key';
    const token = requestCaptchaToken();
    const id = pendingCaptchaRequestId() as number;

    deliverCaptchaToken(id + 99, 'stale');
    expect(pendingCaptchaRequestId()).toBe(id);

    deliverCaptchaToken(id, 'fresh');
    await expect(token).resolves.toBe('fresh');
  });
});
