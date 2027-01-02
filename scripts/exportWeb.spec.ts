type ResolveStampEnv = (input: {
  envCommit?: string;
  envDate?: string;
  head: string | null;
  dirty: boolean | null;
  gitError?: string | null;
  allowDirty: boolean;
  today: string;
}) => { commit: string; date: string };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { resolveStampEnv } = require('./exportWeb.cjs') as { resolveStampEnv: ResolveStampEnv };

const base = {
  envCommit: undefined,
  envDate: undefined,
  head: '3ba9cf7714cc9c9e0fc8bafa1017deebfabb7457',
  dirty: false,
  allowDirty: false,
  today: '2027-01-02',
};

describe('resolveStampEnv', () => {
  it('uses git HEAD and today by default', () => {
    expect(resolveStampEnv(base)).toEqual({ commit: base.head, date: '2027-01-02' });
  });
  it('accepts env commit equal to HEAD and today as explicit date', () => {
    expect(
      resolveStampEnv({ ...base, envCommit: base.head, envDate: '2027-01-02' }),
    ).toEqual({ commit: base.head, date: '2027-01-02' });
  });
  it('rejects stale, impossible and future env dates', () => {
    expect(() => resolveStampEnv({ ...base, envDate: '2020-01-01' })).toThrow(/not today/);
    expect(() => resolveStampEnv({ ...base, envDate: '2027-02-30' })).toThrow(/real/);
    expect(() => resolveStampEnv({ ...base, envDate: '9999-12-31' })).toThrow(/not today/);
  });
  it('fails closed on git error unless allowed', () => {
    expect(() => resolveStampEnv({ ...base, gitError: 'dubious ownership' })).toThrow(/git failed/);
    expect(
      resolveStampEnv({ ...base, gitError: 'dubious ownership', allowDirty: true }).commit,
    ).toBe(base.head);
  });
  it('rejects garbage env commit instead of stamping dev silently', () => {
    expect(() => resolveStampEnv({ ...base, envCommit: 'garbage' })).toThrow(/not a commit SHA/);
  });
  it('rejects env commit disagreeing with HEAD', () => {
    expect(() => resolveStampEnv({ ...base, envCommit: 'a'.repeat(40) })).toThrow(/disagrees/);
  });
  it('rejects a dirty tree unless explicitly allowed', () => {
    expect(() => resolveStampEnv({ ...base, dirty: true })).toThrow(/dirty/);
    expect(resolveStampEnv({ ...base, dirty: true, allowDirty: true }).commit).toBe(base.head);
  });
  it('rejects a malformed date', () => {
    expect(() => resolveStampEnv({ ...base, envDate: '02/01/2027' })).toThrow(/real/);
  });
  it('allows no-git export with explicit env commit (reconstructed tree)', () => {
    expect(resolveStampEnv({ ...base, head: null, dirty: null, envCommit: 'b'.repeat(40) }).commit).toBe(
      'b'.repeat(40),
    );
  });
});

describe('main wiring', () => {
  type Main = (
    argv: string[],
    deps: Record<string, unknown>,
  ) => unknown;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { main } = require('./exportWeb.cjs') as { main: Main };

  function run(argv: string[], overrides: Record<string, unknown> = {}) {
    const spawn = jest.fn(() => ({ status: 0 }));
    const exit = jest.fn((code: number) => code);
    main(argv, {
      env: {},
      cwd: '/repo',
      today: '2027-01-02',
      state: { head: 'a'.repeat(40), dirty: false, gitError: null },
      spawn,
      exit,
      log: jest.fn(),
      warn: jest.fn(),
      errorLog: jest.fn(),
      ...overrides,
    });
    return { spawn, exit };
  }

  it('spawns expo cli via node with args passthrough and stamp env injected', () => {
    const { spawn, exit } = run(['--output-dir', 'dist-web']);
    expect(spawn).toHaveBeenCalledTimes(1);
    const [cmd, args, opts] = spawn.mock.calls[0] as unknown as [
      string,
      string[],
      { env: Record<string, string> },
    ];
    expect(cmd).toBe(process.execPath);
    expect(args[0]).toMatch(/node_modules[/\\]expo[/\\]bin[/\\]cli$/);
    expect(args.slice(1)).toEqual(['export', '--platform', 'web', '--output-dir', 'dist-web']);
    expect(opts.env.EXPO_PUBLIC_BUILD_COMMIT).toBe('a'.repeat(40));
    expect(opts.env.EXPO_PUBLIC_BUILD_DATE).toBe('2027-01-02');
    expect(exit).toHaveBeenCalledWith(0);
  });

  it('propagates a failed export exit code instead of reporting success', () => {
    const { exit } = run([], { spawn: jest.fn(() => ({ status: 3 })) });
    expect(exit).toHaveBeenCalledWith(3);
  });

  it('exits 1 when spawn itself errors', () => {
    const { exit } = run([], {
      spawn: jest.fn(() => ({ error: new Error('ENOENT') })),
    });
    expect(exit).toHaveBeenCalledWith(1);
  });

  it('refuses a dirty tree and does not spawn; --allow-dirty overrides', () => {
    const dirty = { head: 'a'.repeat(40), dirty: true, gitError: null };
    const refused = run([], { state: dirty });
    expect(refused.spawn).not.toHaveBeenCalled();
    expect(refused.exit).toHaveBeenCalledWith(1);
    const allowed = run(['--allow-dirty'], { state: dirty });
    expect(allowed.spawn).toHaveBeenCalledTimes(1);
    // The flag is consumed, not forwarded to expo.
    const args = (allowed.spawn.mock.calls[0] as unknown as [string, string[]])[1];
    expect(args).not.toContain('--allow-dirty');
  });

  it('fails closed on git error', () => {
    const { spawn, exit } = run([], {
      state: { head: null, dirty: null, gitError: 'dubious ownership' },
    });
    expect(spawn).not.toHaveBeenCalled();
    expect(exit).toHaveBeenCalledWith(1);
  });
});
