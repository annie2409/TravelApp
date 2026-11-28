import { fireEvent, render, screen } from '@testing-library/react';
import LoginPage from '@/app/login/page';

const mockRouter = { push: jest.fn() };
const mockAuthState = { hydrate: jest.fn(), setAuth: jest.fn(), user: null };

jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));
jest.mock('@/lib/stores/authStore', () => ({
  useAuthStore: (select: (state: typeof mockAuthState) => unknown) => select(mockAuthState),
}));
jest.mock('@/lib/api', () => ({ authApi: {}, getApiErrorMessage: jest.fn() }));

it('renders login after leaving a Maps page and initializes Google sign-in once its SDK loads', () => {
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
