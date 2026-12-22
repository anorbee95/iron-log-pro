import { clearDiagnostics, readDiagnostics, recordError, redact } from './diagnostics';

describe('ILP-11-04 redacted diagnostics', () => {
  it('removes e-mails, tokens, keys and 6-digit codes, caps length', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.abc_DEF-123';
    const out = redact(`user kovacs.peter+ilp@example.hu failed with ${jwt} key sb_publishable_AbC123 url ?access_token=xyz&x=1 Bearer abc.def code 482913 status 403`);
    expect(out).not.toMatch(/example\.hu|eyJ|sb_publishable|xyz|482913|abc\.def/);
    expect(out).toContain('[e-mail]');
    expect(out).toContain('[token]');
    expect(out).toContain('[kulcs]');
    expect(out).toContain('access_token=[rejtve]');
    expect(out).toContain('[kód]');
    expect(out).toContain('status 403');
    expect(redact('x'.repeat(500)).length).toBe(301);
  });

  it('stores only code, class and redacted message, as a capped local ring buffer', () => {
    clearDiagnostics();
    for (let i = 0; i < 35; i++) recordError('sync failed!', new TypeError(`fetch to owner@example.com #${i}`));
    const all = readDiagnostics();
    expect(all).toHaveLength(30);
    expect(all.at(-1)).toMatchObject({ code: 'sync_failed_', name: 'TypeError', message: 'fetch to [e-mail] #34' });
    expect(JSON.stringify(all)).not.toContain('@example.com');
    clearDiagnostics();
    expect(readDiagnostics()).toEqual([]);
  });
});
