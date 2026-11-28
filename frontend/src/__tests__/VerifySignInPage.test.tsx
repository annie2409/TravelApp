import { StrictMode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import VerifySignInPage from '@/app/login/verify/page';
import { completeSupabaseSignIn } from '@/lib/supabaseApi';

const mockRouter = { push: jest.fn(), replace: jest.fn() };
const mockAuth = { setAuth: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));
jest.mock('@/lib/stores/authStore', () => ({ useAuthStore: (select: (state: typeof mockAuth) => unknown) => select(mockAuth) }));
jest.mock('@/lib/supabase', () => ({ usesSupabase: () => true }));
jest.mock('@/lib/supabaseApi', () => ({ completeSupabaseSignIn: jest.fn() }));
jest.mock('@/lib/api', () => ({ getApiErrorMessage: (error: Error) => error.message }));

beforeEach(() => {
  window.history.replaceState(null, '', '/login/verify?code=single-use-code');
});

it('redeems a callback only once, scrubs its URL, and opens the dashboard', async () => {
  const user = { id: 'existing-user' };
  (completeSupabaseSignIn as jest.Mock).mockResolvedValue({ data: { user, token: 'new-session' } });
  render(<StrictMode><VerifySignInPage /></StrictMode>);
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/dashboard'));
  expect(completeSupabaseSignIn).toHaveBeenCalledTimes(1);
  expect(mockAuth.setAuth).toHaveBeenCalledWith(user, 'new-session');
  expect(window.location.search).toBe('');
});

it('leaves the user at the callback with a retry option after a failed sign-in', async () => {
  (completeSupabaseSignIn as jest.Mock).mockRejectedValue(new Error('Sign-in was declined.'));
  render(<VerifySignInPage />);
  expect(await screen.findByText('Sign-in was declined.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Go Back to Sign In' })).toBeVisible();
  expect(mockAuth.setAuth).not.toHaveBeenCalled();
  expect(mockRouter.replace).not.toHaveBeenCalled();
});
