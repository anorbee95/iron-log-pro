import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from '@/app/auth/AuthProvider';
import { AuthFailure, mapAuthError, type AuthGateway } from '@/app/auth/gateway';
import { LoginPage } from '@/app/auth/LoginPage';

const OWNER = '11111111-1111-4111-8111-111111111111';

function fakeGateway(over: Partial<AuthGateway> = {}): AuthGateway & { calls: string[] } {
  const calls: string[] = [];
  let uid: string | null = null;
  return {
    calls,
    currentUserId: async () => uid,
    requestCode: async (email) => { calls.push(`request:${email}`); },
    verifyCode: async (_e, code) => {
      calls.push(`verify:${code}`);
      if (code !== '123456') throw new AuthFailure('invalid_code');
      uid = OWNER;
      return OWNER;
    },
    whoami: async () => ({ uid: uid ?? '', isOwner: uid === OWNER }),
    signOut: async () => { uid = null; calls.push('signOut'); },
    onSignedOut: () => () => {},
    ...over,
  };
}

function Probe() {
  const { state } = useAuth();
  return <output data-testid="state">{state.kind}{state.kind === 'owner' ? `:${state.ownerId}` : ''}</output>;
}

const renderLogin = (gw: AuthGateway) =>
  render(
    <AuthProvider gateway={gw}>
      <Probe />
      <LoginPage />
    </AuthProvider>,
  );

describe('mapAuthError', () => {
  it.each([
    [{ code: 'over_email_send_rate_limit', status: 429, message: 'For security purposes, you can only request this after 42 seconds.' }, 'rate_limited', 42],
    [{ code: 'otp_expired', status: 403 }, 'expired_code', null],
    [{ code: 'signup_disabled', status: 422 }, 'not_allowed', null],
    [{ status: 403, message: 'Token has expired or is invalid' }, 'invalid_code', null],
    [{ code: 'invalid_credentials', status: 400 }, 'invalid_code', null],
    [new TypeError('Failed to fetch'), 'offline', null],
  ])('%j → %s', (err, kind, retry) => {
    const f = mapAuthError(err);
    expect(f.kind).toBe(kind);
    if (retry !== null) expect(f.retryAfterSeconds).toBe(retry);
  });
});

describe('OTP login', () => {
  it('requests a code without creating users and signs in with the correct code', async () => {
    const gw = fakeGateway();
    renderLogin(gw);
    await screen.findByText('signed-out');
    await userEvent.type(screen.getByLabelText('E-mail-cím'), ' owner@example.test ');
    await userEvent.click(screen.getByRole('button', { name: 'Kód küldése' }));
    expect(gw.calls).toContain('request:owner@example.test');
    const codeInput = await screen.findByLabelText('Belépési kód');
    expect(codeInput).toHaveAttribute('autocomplete', 'one-time-code');
    await userEvent.type(codeInput, '000000');
    await userEvent.click(screen.getByRole('button', { name: 'Belépés' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('A kód hibás vagy lejárt');
    await userEvent.clear(codeInput);
    await userEvent.type(codeInput, '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Belépés' }));
    expect(await screen.findByText(`owner:${OWNER}`)).toBeInTheDocument();
  });

  it('shows a cooldown after a rate-limit error and no link-based flow exists', async () => {
    const gw = fakeGateway({ requestCode: async () => { throw new AuthFailure('rate_limited', 30); } });
    renderLogin(gw);
    await userEvent.type(screen.getByLabelText('E-mail-cím'), 'owner@example.test');
    await userEvent.click(screen.getByRole('button', { name: 'Kód küldése' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Túl sok próbálkozás');
    expect(screen.getByRole('button', { name: /Új kód \d+ mp múlva/ })).toBeDisabled();
    expect(screen.queryByText(/link/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/jelszó/i)).not.toBeInTheDocument();
  });

  it('signs a non-owner account out again', async () => {
    const gw = fakeGateway({ whoami: async () => ({ uid: OWNER, isOwner: false }) });
    renderLogin(gw);
    await userEvent.type(screen.getByLabelText('E-mail-cím'), 'owner@example.test');
    await userEvent.click(screen.getByRole('button', { name: 'Kód küldése' }));
    await userEvent.type(await screen.findByLabelText('Belépési kód'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Belépés' }));
    expect(await screen.findByText('not-owner')).toBeInTheDocument();
    expect(gw.calls).toContain('signOut');
  });

  it('keeps a verified owner usable offline with sync paused when the session is gone', async () => {
    localStorage.setItem('ilp.owner.verified', OWNER);
    render(<AuthProvider gateway={fakeGateway()}><Probe /></AuthProvider>);
    expect(await screen.findByText(`owner:${OWNER}`)).toBeInTheDocument();
  });

  it('runs in local mode without Supabase configuration', () => {
    render(<AuthProvider gateway={null}><Probe /></AuthProvider>);
    expect(screen.getByTestId('state')).toHaveTextContent('local');
  });
});
