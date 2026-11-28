import { fireEvent, render, screen } from '@testing-library/react';
import LoginPage from '@/app/login/page';
import { authApi } from '@/lib/api';
import { startSupabaseOAuth } from '@/lib/supabaseApi';

const mockRouter = { push: jest.fn() };
const mockAuthState = { hydrate: jest.fn(), user: null };

jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));
jest.mock('@/lib/stores/authStore', () => ({
  useAuthStore: (select: (state: typeof mockAuthState) => unknown) => select(mockAuthState),
}));
jest.mock('@/lib/api', () => ({
  authApi: { requestMagicLink: jest.fn() },
  getApiErrorMessage: jest.fn(),
}));
jest.mock('@/lib/supabaseApi', () => ({ startSupabaseOAuth: jest.fn() }));

describe('Supabase sign-in', () => {
  it('starts the Google redirect and keeps email available on failure', async () => {
    jest.mocked(startSupabaseOAuth).mockRejectedValueOnce(new Error('provider unavailable'));
    render(<LoginPage />);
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
