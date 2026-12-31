import { getMagicLinkSender, getSupabase } from '@/lib/supabase';
import {
  completeSupabaseSignIn,
  resetItineraryTimeZoneSupportCacheForTests,
  result,
  startSupabaseOAuth,
  supabaseAuthApi,
  supabaseItineraryApi,
  supabaseProfile,
  supabasePlaceListsApi,
  supabasePlacesApi,
  tripListId,
} from '@/lib/supabaseApi';

jest.mock('@/lib/supabase', () => ({ getMagicLinkSender: jest.fn(), getSupabase: jest.fn() }));

const user = { id: 'profile-id', email: 'member@example.test', name: 'Member', avatar: null };
const signInWithOAuth = jest.fn();
const signInWithOtp = jest.fn();
const exchangeCodeForSession = jest.fn();
const setSession = jest.fn();
const getSession = jest.fn();
const rpc = jest.fn();
const from = jest.fn();

beforeEach(() => {
  jest.resetAllMocks();
  localStorage.clear();
  resetItineraryTimeZoneSupportCacheForTests();
  window.history.replaceState(null, '', '/login');
  (getSupabase as jest.Mock).mockReturnValue({ auth: { signInWithOAuth, exchangeCodeForSession, setSession, getSession }, rpc, from });
  (getMagicLinkSender as jest.Mock).mockReturnValue({ auth: { signInWithOtp } });
  getSession.mockResolvedValue({ data: { session: { access_token: 'supabase-session' } }, error: null });
  rpc.mockResolvedValue({ data: [user], error: null });
});

it('sends Google through Supabase and returns only to the current site callback', async () => {
  window.history.replaceState(null, '', '/login?redirect_to=https%3A%2F%2Felsewhere.example');
  signInWithOAuth.mockResolvedValue({ error: null });
  await startSupabaseOAuth();
  expect(signInWithOAuth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: `${window.location.origin}/login/verify` } });
});

it('uses the stateless email sender for cross-device magic links', async () => {
  signInWithOtp.mockResolvedValue({ error: null });
  await supabaseAuthApi.requestMagicLink(user.email);
  expect(signInWithOtp).toHaveBeenCalledWith({ email: user.email, options: { emailRedirectTo: `${window.location.origin}/login/verify` } });
  expect(getSupabase).not.toHaveBeenCalled();
});

it('uses the redeemed OAuth session and loads its profile', async () => {
  window.history.replaceState(null, '', '/login/verify?code=return-code');
  exchangeCodeForSession.mockResolvedValue({ data: { session: { access_token: 'new-session' } }, error: null });
  await expect(completeSupabaseSignIn()).resolves.toEqual({ data: { user, token: 'new-session' } });
  expect(exchangeCodeForSession).toHaveBeenCalledWith('return-code');
  expect(rpc).toHaveBeenCalledWith('my_profile');
  expect(getSession).not.toHaveBeenCalled();
});

it('rejects an invalid PKCE code even with an existing session', async () => {
  window.history.replaceState(null, '', '/login/verify?code=expired');
  exchangeCodeForSession.mockResolvedValue({ data: { session: null }, error: new Error('private provider detail') });
  await expect(completeSupabaseSignIn()).rejects.toThrow('invalid or expired');
  expect(getSession).not.toHaveBeenCalled();
  expect(rpc).not.toHaveBeenCalled();
});

it.each(['?error=access_denied', '#error=access_denied', '?code=unused#error_description=not-authorized'])(
  'rejects a failed redirect before reading a cached session (%s)', async suffix => {
    window.history.replaceState(null, '', `/login/verify${suffix}`);
    await expect(completeSupabaseSignIn()).rejects.toThrow();
    expect(getSupabase).not.toHaveBeenCalled();
  },
);

it('restores an existing email-link session through the SDK', async () => {
  window.history.replaceState(null, '', '/login/verify#access_token=email-access&refresh_token=email-refresh&type=magiclink');
  setSession.mockResolvedValue({ data: { session: { access_token: 'email-access' } }, error: null });
  await expect(completeSupabaseSignIn()).resolves.toEqual({ data: { user, token: 'email-access' } });
  expect(setSession).toHaveBeenCalledWith({ access_token: 'email-access', refresh_token: 'email-refresh' });
  expect(exchangeCodeForSession).not.toHaveBeenCalled();
});

it('rejects an expired magic-link session instead of trusting legacy local storage', async () => {
  localStorage.setItem('ws_token', 'old-express-token');
  getSession.mockResolvedValue({ data: { session: null }, error: null });
  await expect(completeSupabaseSignIn()).rejects.toThrow('Please sign in again.');
});

it('rejects malformed profile responses', async () => {
  rpc.mockResolvedValue({ data: [{ id: 'id', name: 'No email' }], error: null });
  await expect(supabaseProfile()).rejects.toThrow('Invalid account profile.');
});

it('shows a safe permission error from database authorization', async () => {
  await expect(result(Promise.resolve({ data: null, error: { code: '42501', message: 'internal relation details' } }))).rejects.toThrow('You do not have permission');
});

it('clears an optional activity date without sending an invalid SQL timestamp', async () => {
  const single = jest.fn().mockResolvedValue({ data: { id: 'item', date: null }, error: null });
  const select = jest.fn().mockReturnValue({ single });
  const eq = jest.fn().mockReturnValue({ select });
  const update = jest.fn().mockReturnValue({ eq });
  from.mockReturnValue({ update });
  await supabaseItineraryApi.update('item', { title: 'Stop', date: '' });
  expect(update).toHaveBeenCalledWith({ title: 'Stop', date: null });
});

it('defaults blank activity title to the primary location name at the API boundary', async () => {
  const single = jest.fn().mockResolvedValue({
    data: { id: 'item-new', title: 'Shibuya Sky', location: 'Shibuya Sky, Tokyo' },
    error: null,
  });
  const select = jest.fn().mockReturnValue({ single });
  const insert = jest.fn().mockReturnValue({ select });
  from.mockReturnValue({ insert });
  await supabaseItineraryApi.create({
    tripId: 'trip-1',
    title: '   ',
    location: 'Shibuya Sky, Tokyo',
    dayIndex: 0,
    order: 0,
  });
  expect(insert).toHaveBeenCalledWith(
    expect.objectContaining({
      title: 'Shibuya Sky',
      location: 'Shibuya Sky, Tokyo',
      transportMode: null,
      createdById: user.id,
    })
  );
});

it('falls back cleanly when hosted Supabase does not yet have timeZone columns (PGRST204)', async () => {
  const single = jest
    .fn()
    .mockResolvedValueOnce({
      data: null,
      error: {
        code: 'PGRST204',
        message: "Could not find the 'timeZone' column of 'itinerary_items' in the schema cache",
      },
    })
    .mockResolvedValueOnce({
      data: {
        id: 'item-pre-mig',
        title: 'Senso-ji',
        location: 'Asakusa, Tokyo',
      },
      error: null,
    });
  const select = jest.fn().mockReturnValue({ single });
  const insert = jest.fn().mockReturnValue({ select });
  from.mockReturnValue({ insert });

  const created = await supabaseItineraryApi.create({
    tripId: 'trip-1',
    title: 'Senso-ji',
    location: 'Asakusa, Tokyo',
    timeZone: 'America/New_York',
    timeZoneManual: true,
    dayIndex: 0,
    order: 0,
  });

  expect(insert).toHaveBeenCalledTimes(2);
  expect(insert).toHaveBeenNthCalledWith(
    2,
    expect.not.objectContaining({ timeZone: expect.anything() })
  );
  expect(created.data.timeZone).toBe('America/New_York');
  expect(created.data.timeZoneManual).toBe(true);
});

it('scopes trip lists to one profile and adds existing references idempotently', async () => {
  const listId = tripListId('me', 'trip');
  expect(listId).not.toBe(tripListId('other', 'trip'));
  expect(listId).not.toBe(tripListId('me', 'another'));
  const upsert = jest.fn().mockResolvedValue({ data: null, error: null });
  from.mockReturnValue({ upsert });
  await supabasePlaceListsApi.addToTrip('me', 'trip', 'place');
  expect(from.mock.calls).toEqual([['place_lists'], ['place_list_items']]);
  expect(upsert).toHaveBeenNthCalledWith(1, expect.objectContaining({ id: listId, userId: 'me' }),
    { onConflict: 'id', ignoreDuplicates: true });
  expect(upsert).toHaveBeenNthCalledWith(2, [{ listId, placeId: 'place' }],
    { onConflict: 'listId,placeId', ignoreDuplicates: true });
});

it('stores the resolved venue category for an opaque name and respects an explicit correction', async () => {
  rpc.mockResolvedValue({ data: 'p1', error: null });
  from.mockReturnValue({
    select: () => ({ eq: () => ({ single: async () => ({ data: { id: 'p1' }, error: null }) }) }),
  });
  const input = {
    url: 'https://maps.app.goo.gl/abc',
    preview: Promise.resolve({ name: 'Luna', address: 'Rome', types: ['italian_restaurant'] }),
  };
  await supabasePlacesApi.importUrl(input);
  expect(rpc).toHaveBeenCalledWith('save_place', { payload: expect.objectContaining({ category: 'Restaurant' }) });
  await supabasePlacesApi.importUrl({ ...input, hint: { category: 'Bar' } });
  expect(rpc).toHaveBeenLastCalledWith('save_place', { payload: expect.objectContaining({ category: 'Bar' }) });
  await supabasePlacesApi.importBatch([{ name: 'Luna Hostel' }]);
  expect(rpc).toHaveBeenLastCalledWith('save_place', { payload: expect.objectContaining({ category: 'Hotel' }) });
});

it('reuses the original saved place on a duplicate map link or public map pin', async () => {
  rpc.mockResolvedValue({ data: null, error: { code: '23505' } });
  const place = { id: 'saved', name: 'My nickname' };
  const eq = jest.fn().mockReturnValue({ single: async () => ({ data: place, error: null }) });
  from.mockReturnValue({ select: () => ({ eq }) });
  const link = await supabasePlacesApi.importUrl({
    url: 'https://maps.app.goo.gl/abc', reuseExisting: true,
    preview: Promise.resolve({ name: 'Gallery', address: 'Sydney', placeId: 'abc' }),
  });
  expect(link.data).toEqual(place);
  expect(eq).toHaveBeenCalledWith('dedupeKey', 'gpid:abc');
  const batch = await supabasePlacesApi.importBatch([{ name: 'Gallery', googlePlaceId: 'abc' }]);
  expect(batch.data).toEqual({ created: [], existing: [place], skipped: 1, failed: [] });
});

it('upserts the selected trip memberships in a single deduplicated write', async () => {
  const upsert = jest.fn().mockResolvedValue({ data: null, error: null });
  from.mockReturnValue({ upsert });
  await supabasePlaceListsApi.addToTrip('me', 't', ['one', 'two', 'one']);
  const listId = tripListId('me', 't');
  expect(upsert).toHaveBeenLastCalledWith([{ listId, placeId: 'one' }, { listId, placeId: 'two' }],
    { onConflict: 'listId,placeId', ignoreDuplicates: true });
});
