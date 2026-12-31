import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import SharedTripPage from '@/app/share/[token]/page';
import TripHeader from '@/components/ui/TripHeader';
import LoginPage from '@/app/login/page';
import VerifySignInPage from '@/app/login/verify/page';
import {
  buildLoginHref,
  clearAuthReturnContext,
  consumeAuthReturnPath,
  peekAuthReturnContext,
  sanitizeNextPath,
  stashAuthReturnContext,
} from '@/lib/authRedirect';
import {
  decodeFallbackShareToken,
  encodeFallbackShareToken,
  parseTripLinkInput,
  resolveTripShareToken,
} from '@/lib/shareSnapshot';
import { tripsApi } from '@/lib/api';
import { completeSupabaseSignIn, startSupabaseOAuth } from '@/lib/supabaseApi';
import { useTripStore } from '@/lib/stores/tripStore';
import type { SharedTripPreview, Trip } from '@/types';

let mockShareToken = 'shared-token';
const mockRouter = { push: jest.fn(), replace: jest.fn() };
const mockAuthState = {
  user: { id: 'owner-1', email: 'owner@example.test', name: 'Alice Organizer', avatar: null },
  hydrate: jest.fn(),
  setAuth: jest.fn(),
  isLoading: false,
};

jest.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
  useParams: () => ({ token: mockShareToken }),
}));

jest.mock('@/components/map/MapComponent', () => () => null);

jest.mock('@/lib/stores/authStore', () => ({
  useAuthStore: (selector?: (s: typeof mockAuthState) => unknown) =>
    selector ? selector(mockAuthState) : mockAuthState,
}));

jest.mock('@/lib/api', () => ({
  authApi: { requestMagicLink: jest.fn().mockResolvedValue({ data: { success: true } }) },
  notificationsApi: { list: jest.fn().mockResolvedValue({ data: [] }), readAll: jest.fn(), read: jest.fn() },
  tripsApi: {
    update: jest.fn(),
    listJoinRequests: jest.fn().mockResolvedValue({ data: [] }),
    respondJoinRequest: jest.fn().mockResolvedValue({
      data: { tripId: 'trip-secret-id-999', requestId: 'req-1', status: 'APPROVED' },
    }),
    join: jest.fn(),
    getShared: jest.fn(),
    copy: jest.fn(),
    previewInvite: jest.fn(),
    requestToJoin: jest.fn(),
  },
  getApiErrorMessage: (err: unknown, fallback: string) =>
    err instanceof Error && err.message ? err.message : fallback,
}));

jest.mock('@/lib/supabaseApi', () => ({
  startSupabaseOAuth: jest.fn(),
  completeSupabaseSignIn: jest.fn(),
}));

jest.mock('@/lib/supabase', () => ({
  getSupabase: () => ({
    channel: () => ({
      on: function on() {
        return this;
      },
      subscribe: () => ({}),
    }),
    removeChannel: jest.fn(),
  }),
}));

const fixtureTrip: Trip = {
  id: 'trip-secret-id-999',
  name: 'Kyoto Autumn Escape',
  description: 'Temples and autumn foliage',
  destination: 'Kyoto, Japan',
  startDate: '2026-11-10',
  endDate: '2026-11-15',
  inviteCode: 'RAW-INVITE-CODE-XYZ789',
  shareToken: 'RAW-SHARE-TOKEN-ABC123',
  ownerId: 'owner-1',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  owner: { id: 'owner-1', email: 'owner@example.test', name: 'Alice Organizer' },
  members: [
    {
      id: 'm-1',
      userId: 'owner-1',
      tripId: 'trip-secret-id-999',
      role: 'OWNER',
      joinedAt: '2026-01-01T00:00:00Z',
      user: { id: 'owner-1', email: 'owner@example.test', name: 'Alice Organizer' },
    },
  ],
};

describe('Trip Share & Collaborator Invite helpers and UI', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockShareToken = 'shared-token';
    clearAuthReturnContext();
    useTripStore.getState().reset();
    mockAuthState.user = {
      id: 'owner-1',
      email: 'owner@example.test',
      name: 'Alice Organizer',
      avatar: null,
    };
    window.history.replaceState(null, '', '/');
    Object.assign(navigator, {
      clipboard: { writeText: jest.fn().mockResolvedValue(undefined) },
    });
  });

  it('changes the trip default in settings and restores it if a later save fails', async () => {
    const saved = jest.fn();
    const { rerender } = render(<TripHeader trip={fixtureTrip} onBack={jest.fn()} onTransportChanged={saved} />);
    fireEvent.click(screen.getByRole('button', { name: 'Trip settings' }));
    const select = screen.getByRole('combobox', { name: 'Default transport' });
    expect(select).toHaveValue('Driving');
    const updated = { ...fixtureTrip, defaultTransportMode: 'Cycling' as const };
    jest.mocked(tripsApi.update).mockResolvedValueOnce({ data: updated });
    fireEvent.change(select, { target: { value: 'Cycling' } });
    expect(tripsApi.update).toHaveBeenCalledWith(fixtureTrip.id, { defaultTransportMode: 'Cycling' });
    await waitFor(() => expect(saved).toHaveBeenCalledWith('Cycling'));
    rerender(<TripHeader trip={updated} onBack={jest.fn()} onTransportChanged={saved} />);
    jest.mocked(tripsApi.update).mockRejectedValueOnce(new Error('network unavailable'));
    fireEvent.change(select, { target: { value: 'Walking' } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn’t save/i);
    expect(select).toHaveValue('Cycling');
    expect(saved).toHaveBeenCalledTimes(1);
  });

  const preview: SharedTripPreview = {
    id: fixtureTrip.id, name: fixtureTrip.name, isMember: false,
    ownerName: 'Organizer', memberCount: 1, requestStatus: null, itineraryItems: [],
  };

  it('confirms a member copy in settings before opening the private trip', async () => {
    jest.mocked(tripsApi.copy).mockResolvedValueOnce('copy-id');
    render(<TripHeader trip={fixtureTrip} onBack={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Trip settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy itinerary' }));
    const dialog = screen.getByRole('dialog', { name: 'Copy itinerary?' });
    expect(dialog).toHaveTextContent('Budgets are included.');
    expect(dialog).toHaveTextContent('Activities reset to Planned.');
    expect(tripsApi.copy).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Create copy' }));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/trip/copy-id'));
    expect(tripsApi.copy).toHaveBeenCalledTimes(1);
    expect(tripsApi.copy).toHaveBeenCalledWith(fixtureTrip.id, undefined);
  });

  it('copies from a live preview without joining or exposing errors, and allows a retry', async () => {
    jest.mocked(tripsApi.getShared).mockResolvedValueOnce({ data: preview });
    jest.mocked(tripsApi.copy).mockRejectedValueOnce(new Error('private database details'))
      .mockResolvedValueOnce('viewer-copy');
    render(<SharedTripPage />);
    const copy = await screen.findByRole('button', { name: 'Copy itinerary' });
    fireEvent.click(copy);
    expect(screen.getByRole('dialog')).toHaveTextContent('Budgets stay private.');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(tripsApi.copy).not.toHaveBeenCalled();
    fireEvent.click(copy);
    fireEvent.click(screen.getByRole('button', { name: 'Create copy' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Check your trips');
    expect(screen.queryByText(/private database details/)).toBeNull();
    expect(mockRouter.push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Create copy' }));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/trip/viewer-copy'));
    expect(tripsApi.copy).toHaveBeenCalledWith(fixtureTrip.id, mockShareToken);
    expect(tripsApi.requestToJoin).not.toHaveBeenCalled();
  });

  it.each(['signed-out', 'snapshot'])('hides copying for a %s preview', async source => {
    if (source === 'signed-out') mockAuthState.user = null as unknown as typeof mockAuthState.user;
    else mockShareToken = encodeFallbackShareToken(fixtureTrip, []);
    jest.mocked(tripsApi.getShared).mockResolvedValueOnce({ data: preview });
    render(<SharedTripPage />);
    expect(await screen.findByText('Read-only preview')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Copy itinerary' })).toBeNull();
  });

  it('sanitizes next return URLs and preserves auth return context across OAuth and OTP verify', async () => {
    expect(sanitizeNextPath('/share/tok-1?requestJoin=1')).toBe('/share/tok-1?requestJoin=1');
    expect(sanitizeNextPath('/join/inv-1')).toBe('/join/inv-1');
    expect(sanitizeNextPath('//evil.example/phish')).toBeNull();
    expect(sanitizeNextPath('https://evil.example/phish')).toBeNull();
    expect(sanitizeNextPath('/login?next=/dashboard')).toBeNull();

    const href = buildLoginHref({
      nextPath: '/share/tok-1?requestJoin=1',
      mode: 'signup',
      tripName: 'Kyoto Autumn Escape',
      intent: 'share-request',
    });
    expect(href).toContain('next=%2Fshare%2Ftok-1%3FrequestJoin%3D1');
    expect(href).toContain('mode=signup');

    // Simulate logged-out visitor arriving at /login?next=...&mode=signup
    mockAuthState.user = null as unknown as typeof mockAuthState.user;
    window.history.replaceState(null, '', href);

    const { unmount } = render(<LoginPage />);
    expect(await screen.findByText(/Create your account/i)).toBeVisible();
    expect(
      screen.getByText(/request edit access to “Kyoto Autumn Escape”/i)
    ).toBeVisible();

    unmount();

    // Context was stashed in storage; now simulate returning on /login/verify?code=oauth-code
    expect(peekAuthReturnContext()?.nextPath).toBe('/share/tok-1?requestJoin=1');
    window.history.replaceState(null, '', '/login/verify?code=oauth-code');
    jest.mocked(completeSupabaseSignIn).mockResolvedValueOnce({
      data: {
        user: { id: 'u-new', email: 'new@example.test', name: 'New Traveler' },
        token: 'jwt-1',
      },
    });

    render(<VerifySignInPage />);
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith('/share/tok-1?requestJoin=1')
    );
    expect(peekAuthReturnContext()).toBeNull();
  });

  it('encodes fallback share snapshots without leaking inviteCode or member emails', () => {
    const tripWithoutDbShareToken: Trip = { ...fixtureTrip, shareToken: null };
    const token = resolveTripShareToken(tripWithoutDbShareToken, []);
    expect(token.startsWith('s1.')).toBe(true);

    const decoded = decodeFallbackShareToken(token);
    expect(decoded?.name).toBe('Kyoto Autumn Escape');
    expect(JSON.stringify(decoded)).not.toContain('RAW-INVITE-CODE-XYZ789');
    expect(JSON.stringify(decoded)).not.toContain('owner@example.test');

    // When DB shareToken is present, resolveTripShareToken prefers it directly
    expect(resolveTripShareToken(fixtureTrip, [])).toBe('RAW-SHARE-TOKEN-ABC123');

    expect(parseTripLinkInput('https://app.example/share/RAW-SHARE-TOKEN-ABC123')).toEqual({
      kind: 'share',
      token: 'RAW-SHARE-TOKEN-ABC123',
    });
    expect(parseTripLinkInput('https://app.example/join/RAW-INVITE-CODE-XYZ789')).toEqual({
      kind: 'invite',
      code: 'RAW-INVITE-CODE-XYZ789',
    });
  });

  it('groups sharing and invitations under Trip settings, hides raw IDs and approves join requests', async () => {
    const pendingReq = {
      id: 'req-1',
      tripId: fixtureTrip.id,
      userId: 'requester-2',
      status: 'PENDING' as const,
      note: 'Would love to add ramen spots!',
      createdAt: new Date().toISOString(),
      userName: 'Benny Traveler',
      userEmail: 'benny@example.test',
      userAvatar: null,
    };
    useTripStore.getState().setJoinRequests([pendingReq]);
    jest.mocked(tripsApi.listJoinRequests).mockResolvedValue({ data: [pendingReq] });

    const onMembersChanged = jest.fn();
    const { container } = render(
      <TripHeader
        trip={fixtureTrip}
        onBack={jest.fn()}
        onMembersChanged={onMembersChanged}
      />
    );

    const settings = screen.getByRole('button', { name: 'Trip settings' });
    expect(settings).toHaveAccessibleDescription(/1 pending request/);
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Invite' })).toBeNull();
    fireEvent.click(settings);
    expect(screen.queryByRole('button', { name: 'Edit trip dates' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Share' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Invite' })).toBeVisible();
    expect(screen.getByTestId('invite-pending-badge')).toHaveTextContent('1');

    // Raw inviteCode, shareToken, and trip.id must never appear in rendered text
    expect(container.textContent).not.toContain('RAW-INVITE-CODE-XYZ789');
    expect(container.textContent).not.toContain('RAW-SHARE-TOKEN-ABC123');
    expect(container.textContent).not.toContain('trip-secret-id-999');

    // Open Share modal -> copies /share/... link without showing raw token
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(screen.getByText('Read-Only Preview')).toBeVisible();
    expect(document.body.textContent).not.toContain('RAW-SHARE-TOKEN-ABC123');
    fireEvent.click(screen.getByRole('button', { name: /Copy Share Link/i }));
    await waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        expect.stringContaining('/share/RAW-SHARE-TOKEN-ABC123')
      )
    );

    // Switch to Collaborator Invite modal -> see pending request & approve
    fireEvent.click(screen.getByRole('button', { name: /Invite Editors/i }));
    expect(await screen.findByText('Benny Traveler')).toBeVisible();
    expect(screen.getByText(/Would love to add ramen spots!/i)).toBeVisible();
    expect(document.body.textContent).not.toContain('RAW-INVITE-CODE-XYZ789');

    fireEvent.click(screen.getByRole('button', { name: /Approve Edit Access/i }));
    await waitFor(() =>
      expect(tripsApi.respondJoinRequest).toHaveBeenCalledWith('req-1', 'APPROVE')
    );
    expect(onMembersChanged).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText(/Benny Traveler now has edit access/i)
    ).toBeVisible();
  });

  it('redirects already-signed-in visitors on /login?next=... straight back to target', async () => {
    stashAuthReturnContext({
      nextPath: '/join/INVITE-123',
      mode: 'login',
      intent: 'invite-join',
    });
    expect(consumeAuthReturnPath('/join/INVITE-123')).toBe('/join/INVITE-123');
    expect(startSupabaseOAuth).not.toHaveBeenCalled();
  });
});
