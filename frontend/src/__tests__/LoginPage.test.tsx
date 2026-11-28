import { fireEvent, render, screen } from '@testing-library/react';
import LoginPage from '@/app/login/page';
import { authApi } from '@/lib/api';
import { usesSupabase } from '@/lib/supabase';
import { startSupabaseOAuth } from '@/lib/supabaseApi';

const mockRouter = { push: jest.fn() };
const mockAuthState = { hydrate: jest.fn(), setAuth: jest.fn(), user: null };

jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));
jest.mock('@/lib/stores/authStore', () => ({
  useAuthStore: (select: (state: typeof mockAuthState) => unknown) => select(mockAuthState),
}));
jest.mock('@/lib/api', () => ({
  authApi: { requestMagicLink: jest.fn() },
  getApiErrorMessage: jest.fn(),
}));
jest.mock('@/lib/supabase', () => ({ usesSupabase: jest.fn() }));
jest.mock('@/lib/supabaseApi', () => ({ startSupabaseOAuth: jest.fn() }));

const oauthFlag = 'NEXT_PUBLIC_SUPABASE_GOOGLE_OAUTH';
const originalFlag = process.env[oauthFlag];

afterEach(() => {
  if (originalFlag === undefined) delete process.env[oauthFlag];
  else process.env[oauthFlag] = originalFlag;
});

it.each([
  { mode: 'Express', supabase: false, flag: 'true' },
  { mode: 'Supabase without hosted OAuth', supabase: true, flag: undefined },
])('initializes the existing Google SDK after leaving Maps in $mode mode', ({ supabase, flag }) => {
  jest.mocked(usesSupabase).mockReturnValue(supabase);
  if (flag === undefined) delete process.env[oauthFlag];
  else process.env[oauthFlag] = flag;
  const originalGoogle = window.google;
  const envKey = 'NEXT_PUBLIC_GOOGLE_CLIENT_ID';
  const originalClientId = process.env[envKey];
  process.env[envKey] = 'test-client-id';
  const scriptId = 'google-identity-services-script';
  window.google = { maps: {} } as typeof window.google;
  try {
    render(<LoginPage />);
    expect(screen.getByRole('heading', { name: 'Welcome to WanderSync' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Continue with Email' })).toBeVisible();

    const initialize = jest.fn();
    const renderButton = jest.fn();
    window.google = { ...window.google, accounts: { id: { initialize, renderButton } } };
    const script = document.getElementById(scriptId);
    expect(script).toBeInTheDocument();
    fireEvent.load(script!);
    expect(initialize).toHaveBeenCalledWith(expect.objectContaining({ client_id: 'test-client-id' }));
    expect(renderButton).toHaveBeenCalledTimes(1);
  } finally {
    window.google = originalGoogle;
    if (originalClientId === undefined) delete process.env[envKey];
    else process.env[envKey] = originalClientId;
    document.getElementById(scriptId)?.remove();
  }
});

describe('hosted Supabase sign-in', () => {
  beforeEach(() => {
    jest.mocked(usesSupabase).mockReturnValue(true);
    process.env[oauthFlag] = 'true';
  });

  it('starts the Google redirect and keeps email available on failure', async () => {
    jest.mocked(startSupabaseOAuth).mockRejectedValueOnce(new Error('provider unavailable'));
    render(<LoginPage />);
    expect(document.getElementById('google-identity-services-script')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(startSupabaseOAuth).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Opening Google…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Continue with Email' })).toBeDisabled();
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t start Google sign-in');
    expect(screen.getByRole('button', { name: 'Continue with Email' })).toBeEnabled();
  });

  it('shows Google and still sends email magic links', async () => {
    render(<LoginPage />);
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'test@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Email' }));
    expect(authApi.requestMagicLink).toHaveBeenCalledWith('test@example.com');
    expect(await screen.findByText('Check your inbox!')).toBeVisible();
    expect(startSupabaseOAuth).not.toHaveBeenCalled();
  });
});
