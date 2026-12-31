import fs from 'fs';
import path from 'path';
import { expect, test, type Page } from '@playwright/test';
import { loadFrontendEnvLocal } from './helpers/mobileAuth';

const OWNER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const REQUESTER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const INVITEE_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const TRIP_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const RAW_INVITE_CODE = 'INVITE-SECRET-CODE-987654';
const RAW_SHARE_TOKEN = 'SHARE-PUBLIC-TOKEN-123456';

function b64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function fakeJwt(sub: string, email: string, exp: number): string {
  return `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({
    sub,
    email,
    role: 'authenticated',
    aud: 'authenticated',
    exp,
  })}.sig`;
}

function supabaseStorageKey(): string {
  loadFrontendEnvLocal();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://example.supabase.co';
  const ref = new URL(url).hostname.split('.')[0];
  return `sb-${ref}-auth-token`;
}

interface MockWorldState {
  currentUser: { id: string; email: string; name: string; avatar: null } | null;
  members: Array<{
    id: string;
    userId: string;
    tripId: string;
    role: 'OWNER' | 'EDITOR' | 'MEMBER';
    joinedAt: string;
    user: { id: string; email: string; name: string; avatar: null };
  }>;
  joinRequests: Array<{
    id: string;
    tripId: string;
    userId: string;
    status: 'PENDING' | 'APPROVED' | 'DECLINED';
    note: string | null;
    createdAt: string;
    userName: string;
    userEmail: string;
    userAvatar: null;
  }>;
  nextAuthUser: { id: string; email: string; name: string; avatar: null };
}

function createInitialWorld(): MockWorldState {
  const owner = {
    id: OWNER_ID,
    email: 'alice@example.test',
    name: 'Alice Chen',
    avatar: null,
  };
  return {
    currentUser: null,
    members: [
      {
        id: 'mem-owner',
        userId: OWNER_ID,
        tripId: TRIP_ID,
        role: 'OWNER',
        joinedAt: '2026-10-01T00:00:00Z',
        user: owner,
      },
    ],
    joinRequests: [],
    nextAuthUser: {
      id: REQUESTER_ID,
      email: 'benny@example.test',
      name: 'Benny Hwang',
      avatar: null,
    },
  };
}

async function installShareInviteMocks(
  page: Page,
  baseURL: string | undefined,
  world: MockWorldState
) {
  const items = [
    {
      id: 'stop-1',
      tripId: TRIP_ID,
      title: 'Fushimi Inari Taisha',
      category: 'Attraction',
      status: 'Planned',
      dayIndex: 0,
      order: 0,
      startTime: '08:30',
      endTime: '11:00',
      location: '68 Fukakusa Yabunouchicho, Fushimi Ward, Kyoto',
      lat: 34.9671,
      lng: 135.7727,
      placeId: null,
      notes: 'Walk through the Senbon Torii gates early in the morning.',
      createdById: OWNER_ID,
      createdBy: { id: OWNER_ID, email: 'alice@example.test', name: 'Alice Chen', avatar: null },
      date: '2026-11-10',
    },
    {
      id: 'stop-2',
      tripId: TRIP_ID,
      title: 'Nishiki Market Tasting Walk',
      category: 'Food',
      status: 'Booked',
      dayIndex: 0,
      order: 1,
      startTime: '12:00',
      endTime: '14:00',
      location: 'Nakagyo Ward, Kyoto',
      lat: 35.005,
      lng: 135.7649,
      placeId: null,
      notes: 'Matcha sweets and grilled seafood skewers.',
      createdById: OWNER_ID,
      createdBy: { id: OWNER_ID, email: 'alice@example.test', name: 'Alice Chen', avatar: null },
      date: '2026-11-10',
    },
  ];

  const json = (data: unknown, status = 200) => ({
    status,
    contentType: 'application/json',
    body: JSON.stringify(data),
  });

  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (baseURL && url.origin === new URL(baseURL).origin) {
      return route.continue();
    }
    if (url.hostname.includes('fontshare') || url.hostname.includes('fonts.')) {
      return route.continue();
    }

    if (url.pathname.startsWith('/auth/v1/')) {
      if (url.pathname.endsWith('/authorize')) {
        const redirectTo =
          url.searchParams.get('redirect_to') || `${baseURL}/login/verify`;
        return route.fulfill({
          status: 302,
          headers: {
            Location: `${redirectTo}${
              redirectTo.includes('?') ? '&' : '?'
            }code=pkce-signup-code-1`,
          },
          body: '',
        });
      }
      if (url.pathname.endsWith('/otp') && req.method() === 'POST') {
        return route.fulfill(json({}));
      }
      if (url.pathname.includes('/token')) {
        world.currentUser = { ...world.nextAuthUser };
        const exp = Math.floor(Date.now() / 1000) + 3600;
        return route.fulfill(
          json({
            access_token: fakeJwt(world.currentUser.id, world.currentUser.email, exp),
            refresh_token: 'mock-refresh-token',
            expires_in: 3600,
            token_type: 'bearer',
            user: {
              id: world.currentUser.id,
              email: world.currentUser.email,
              aud: 'authenticated',
              role: 'authenticated',
              app_metadata: {},
              user_metadata: { full_name: world.currentUser.name },
            },
          })
        );
      }
      if (url.pathname.endsWith('/user')) {
        if (!world.currentUser) return route.fulfill(json({ message: 'Unauthorized' }, 401));
        return route.fulfill(
          json({
            id: world.currentUser.id,
            email: world.currentUser.email,
            role: 'authenticated',
            aud: 'authenticated',
          })
        );
      }
      if (url.pathname.endsWith('/logout')) {
        world.currentUser = null;
        return route.fulfill(json({}));
      }
      return route.fulfill(json({}));
    }

    if (url.pathname.startsWith('/rest/v1/')) {
      const p = url.pathname;
      const body = req.method() === 'POST' ? req.postDataJSON?.() ?? {} : {};

      if (p.endsWith('/rpc/my_profile')) {
        if (!world.currentUser) return route.fulfill(json([], 401));
        return route.fulfill(json([world.currentUser]));
      }

      if (p.endsWith('/rpc/get_shared_trip')) {
        if (body.share_token !== RAW_SHARE_TOKEN) {
          return route.fulfill(json({ message: 'Invalid or expired share link' }, 400));
        }
        const isMember = Boolean(
          world.currentUser &&
            world.members.some((m) => m.userId === world.currentUser!.id)
        );
        const existingReq = world.currentUser
          ? world.joinRequests.find((r) => r.userId === world.currentUser!.id)
          : undefined;
        return route.fulfill(
          json({
            id: TRIP_ID,
            name: 'Kyoto Autumn Escape',
            description: 'Five days exploring temples, bamboo groves, and evening food alleys.',
            destination: 'Kyoto, Japan',
            startDate: '2026-11-10',
            endDate: '2026-11-15',
            coverImage: null,
            ownerName: 'Alice Chen',
            memberCount: world.members.length,
            isMember,
            requestStatus: existingReq?.status ?? null,
            itineraryItems: items.map(({ createdBy, createdById, ...safe }) => {
              void createdBy;
              void createdById;
              return safe;
            }),
          })
        );
      }

      if (p.endsWith('/rpc/preview_trip_invite')) {
        if (body.invite_code !== RAW_INVITE_CODE) {
          return route.fulfill(json({ message: 'Invalid invite code' }, 400));
        }
        const isMember = Boolean(
          world.currentUser &&
            world.members.some((m) => m.userId === world.currentUser!.id)
        );
        return route.fulfill(
          json({
            id: TRIP_ID,
            name: 'Kyoto Autumn Escape',
            description: 'Five days exploring temples, bamboo groves, and evening food alleys.',
            destination: 'Kyoto, Japan',
            startDate: '2026-11-10',
            endDate: '2026-11-15',
            coverImage: null,
            ownerName: 'Alice Chen',
            memberCount: world.members.length,
            isMember,
          })
        );
      }

      if (p.endsWith('/rpc/request_to_join_trip')) {
        if (!world.currentUser) {
          return route.fulfill(json({ code: '42501', message: 'Sign-in required' }, 403));
        }
        if (world.members.some((m) => m.userId === world.currentUser!.id)) {
          return route.fulfill(json({ tripId: TRIP_ID, status: 'ALREADY_MEMBER' }));
        }
        const existing = world.joinRequests.find((r) => r.userId === world.currentUser!.id);
        if (existing) {
          existing.status = 'PENDING';
          existing.note = body.request_note ?? existing.note;
          return route.fulfill(
            json({ tripId: TRIP_ID, requestId: existing.id, status: 'PENDING' })
          );
        }
        const created = {
          id: 'join-req-1',
          tripId: TRIP_ID,
          userId: world.currentUser.id,
          status: 'PENDING' as const,
          note: body.request_note ?? null,
          createdAt: new Date().toISOString(),
          userName: world.currentUser.name,
          userEmail: world.currentUser.email,
          userAvatar: null,
        };
        world.joinRequests.push(created);
        return route.fulfill(
          json({ tripId: TRIP_ID, requestId: created.id, status: 'PENDING' })
        );
      }

      if (p.endsWith('/rpc/list_trip_join_requests')) {
        return route.fulfill(
          json(world.joinRequests.filter((r) => r.status === 'PENDING'))
        );
      }

      if (p.endsWith('/rpc/respond_trip_join_request')) {
        const reqItem = world.joinRequests.find((r) => r.id === body.request_id);
        if (!reqItem) return route.fulfill(json({ message: 'Not found' }, 404));
        if (body.decision === 'APPROVE') {
          reqItem.status = 'APPROVED';
          if (!world.members.some((m) => m.userId === reqItem.userId)) {
            world.members.push({
              id: `mem-${reqItem.userId}`,
              userId: reqItem.userId,
              tripId: TRIP_ID,
              role: 'EDITOR',
              joinedAt: new Date().toISOString(),
              user: {
                id: reqItem.userId,
                email: reqItem.userEmail,
                name: reqItem.userName,
                avatar: null,
              },
            });
          }
          return route.fulfill(
            json({ tripId: TRIP_ID, requestId: reqItem.id, status: 'APPROVED' })
          );
        }
        reqItem.status = 'DECLINED';
        return route.fulfill(
          json({ tripId: TRIP_ID, requestId: reqItem.id, status: 'DECLINED' })
        );
      }

      if (p.endsWith('/rpc/join_trip')) {
        if (body.invite_code !== RAW_INVITE_CODE) {
          return route.fulfill(json({ message: 'Invalid invite code' }, 400));
        }
        if (world.currentUser && !world.members.some((m) => m.userId === world.currentUser!.id)) {
          world.members.push({
            id: `mem-${world.currentUser.id}`,
            userId: world.currentUser.id,
            tripId: TRIP_ID,
            role: 'EDITOR',
            joinedAt: new Date().toISOString(),
            user: { ...world.currentUser },
          });
        }
        return route.fulfill(json(TRIP_ID));
      }

      if (p.endsWith('/rpc/unread_trip_comments')) return route.fulfill(json([]));

      if (p.includes('/trips')) {
        const tripPayload = {
          id: TRIP_ID,
          name: 'Kyoto Autumn Escape',
          description: 'Five days exploring temples, bamboo groves, and evening food alleys.',
          destination: 'Kyoto, Japan',
          startDate: '2026-11-10',
          endDate: '2026-11-15',
          inviteCode: RAW_INVITE_CODE,
          shareToken: RAW_SHARE_TOKEN,
          ownerId: OWNER_ID,
          createdAt: '2026-10-01T00:00:00Z',
          updatedAt: '2026-10-02T00:00:00Z',
          owner: world.members[0].user,
          members: world.members,
          itineraryItems: [{ count: items.length }],
          messages: [{ count: 0 }],
        };
        const idEq = url.searchParams.get('id');
        if (idEq?.startsWith('eq.')) return route.fulfill(json(tripPayload));
        return route.fulfill(json([tripPayload]));
      }

      if (p.includes('/itinerary_items')) return route.fulfill(json(items));
      if (p.includes('/messages')) return route.fulfill(json([]));
      if (p.includes('/suggestions')) return route.fulfill(json([]));
      if (p.includes('/notifications')) return route.fulfill(json([]));
      if (p.includes('/trip_members')) return route.fulfill(json(world.members));
      if (p.includes('/trip_comments')) return route.fulfill(json([]));
      return route.fulfill(json([]));
    }

    return route.abort();
  });
}

async function seedBrowserSession(
  page: Page,
  user: { id: string; email: string; name: string }
) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const key = supabaseStorageKey();
  const session = {
    access_token: fakeJwt(user.id, user.email, exp),
    refresh_token: 'mock-refresh-token',
    expires_at: exp,
    expires_in: 3600,
    token_type: 'bearer',
    user: {
      id: user.id,
      email: user.email,
      aud: 'authenticated',
      role: 'authenticated',
      app_metadata: {},
      user_metadata: { full_name: user.name },
    },
  };
  await page.evaluate(
    ([storageKey, value]) => {
      window.localStorage.setItem(storageKey, JSON.stringify(value));
    },
    [key, session] as const
  );
}

test.describe('Trip Share (Read-Only + Request to Join) & Collaborator Invite flows', () => {
  test('logged-out visitor previews shared trip, signs up, requests edit access, and owner approves for full edit access', async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const world = createInitialWorld();
    await installShareInviteMocks(page, baseURL, world);

    const screenshotDir = process.env.SHARE_INVITE_SCREENSHOT_DIR;
    if (screenshotDir) {
      fs.mkdirSync(screenshotDir, { recursive: true });
    }

    // 1. Unauthenticated visitor opens read-only Share URL
    await page.goto(`/share/${RAW_SHARE_TOKEN}`);
    await expect(page.getByText('Read-only preview')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Kyoto Autumn Escape' })).toBeVisible();
    await expect(page.getByText('Fushimi Inari Taisha')).toBeVisible();
    await expect(page.getByText('Nishiki Market Tasting Walk')).toBeVisible();

    // Edit controls must NOT appear on read-only share view
    await expect(page.getByRole('button', { name: '+ Add Activity' })).toHaveCount(0);
    await expect(page.getByLabel('Edit activity')).toHaveCount(0);
    await expect(page.getByLabel('Delete activity')).toHaveCount(0);

    // Raw tokens / IDs must never appear in visible text
    const sharedBodyText = await page.locator('body').innerText();
    expect(sharedBodyText).not.toContain(RAW_SHARE_TOKEN);
    expect(sharedBodyText).not.toContain(RAW_INVITE_CODE);
    expect(sharedBodyText).not.toContain(TRIP_ID);

    if (screenshotDir) {
      await page.waitForTimeout(250);
      await page.screenshot({
        path: path.join(screenshotDir, 'web-shared-readonly-trip.png'),
      });
    }

    // 2. Visitor clicks "Request to Join" -> directed to Sign Up with contextual trip banner
    await page.getByRole('button', { name: 'Request to Join' }).first().click();
    await expect(page).toHaveURL(/\/login\?.*mode=signup/);
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await expect(
      page.getByText('Sign in or create an account to request edit access to “Kyoto Autumn Escape”.')
    ).toBeVisible();

    // 3. Click "Continue with Google" -> real PKCE code_verifier generated -> /auth/v1/authorize -> /login/verify?code=... -> /share/[token]?requestJoin=1
    await page.getByRole('button', { name: 'Continue with Google' }).click();
    await expect(page).toHaveURL(`/share/${RAW_SHARE_TOKEN}?requestJoin=1`);
    await expect(
      page.getByText('Request edit access to Kyoto Autumn Escape')
    ).toBeVisible();

    // 4. Submit Join Request with optional note
    await page
      .getByLabel('Note for organizers (optional)')
      .fill('Hey Alice! Excited to add dinner spots for Day 2.');
    await page.getByRole('button', { name: 'Send Join Request' }).click();
    await expect(
      page.getByText('Join request sent — waiting for trip member approval')
    ).toBeVisible();

    // 5. Switch session to Trip Owner -> sees the pending badge on Trip settings and opens sharing actions
    const ownerProfile = {
      id: OWNER_ID,
      email: 'alice@example.test',
      name: 'Alice Chen',
      avatar: null,
    };
    world.currentUser = ownerProfile;
    await seedBrowserSession(page, ownerProfile);

    await page.goto(`/trip/${TRIP_ID}`);
    await expect(page.getByRole('heading', { name: 'Trip Itinerary' })).toBeVisible();
    await expect(page.getByTestId('invite-pending-badge')).toHaveText('1');
    await page.getByRole('button', { name: 'Trip settings' }).click();
    await expect(page.getByRole('button', { name: 'Share' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Invite' })).toBeVisible();

    // Zero raw IDs or invite codes in Trip workspace
    const workspaceText = await page.locator('body').innerText();
    expect(workspaceText).not.toContain(RAW_INVITE_CODE);
    expect(workspaceText).not.toContain(RAW_SHARE_TOKEN);
    expect(workspaceText).not.toContain(TRIP_ID);

    if (screenshotDir) {
      await page.waitForTimeout(250);
      await page.screenshot({
        path: path.join(screenshotDir, 'web-share-and-invite-buttons.png'),
      });
    }

    // 6. Owner opens Invite modal, reviews pending request, captures screenshot, and approves!
    await page.getByRole('button', { name: 'Invite' }).click();
    await expect(page.getByRole('heading', { name: 'Invite Collaborators' })).toBeVisible();
    await expect(page.getByText('Benny Hwang')).toBeVisible();
    await expect(
      page.getByText(/Hey Alice! Excited to add dinner spots for Day 2\./)
    ).toBeVisible();

    const modalText = await page.locator('body').innerText();
    expect(modalText).not.toContain(RAW_INVITE_CODE);

    if (screenshotDir) {
      await page.waitForTimeout(350);
      await page.screenshot({
        path: path.join(screenshotDir, 'web-invite-join-requests-modal.png'),
      });
    }

    await page.getByRole('button', { name: 'Approve Edit Access' }).click();
    await expect(
      page.getByText('Benny Hwang now has edit access to Kyoto Autumn Escape.')
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();

    // 7. Switch back to Benny -> reopening share link shows "Open Full Trip" and grants edit access!
    const requesterProfile = {
      id: REQUESTER_ID,
      email: 'benny@example.test',
      name: 'Benny Hwang',
      avatar: null,
    };
    world.currentUser = requesterProfile;
    await seedBrowserSession(page, requesterProfile);

    await page.goto(`/share/${RAW_SHARE_TOKEN}`);
    await expect(
      page.getByText("You're already a collaborator on this trip")
    ).toBeVisible();
    await page.getByRole('button', { name: 'Open Full Trip' }).first().click();
    await expect(page).toHaveURL(`/trip/${TRIP_ID}`);
    await expect(page.getByRole('button', { name: '+ Add Activity' })).toBeVisible();
  });

  test('logged-out visitor opening /join/[inviteCode] sees clean invite card, signs in via email magic link /verify, and joins with edit access', async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const world = createInitialWorld();
    world.nextAuthUser = {
      id: INVITEE_ID,
      email: 'collaborator@example.test',
      name: 'Chloe Collaborator',
      avatar: null,
    };
    await installShareInviteMocks(page, baseURL, world);

    // 1. Open /join/[inviteCode] while logged out -> welcoming invitation card without raw code
    await page.goto(`/join/${RAW_INVITE_CODE}`);
    await expect(page.getByText('Collaborator Invite · Edit Access')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Join “Kyoto Autumn Escape”' })
    ).toBeVisible();

    const joinCardText = await page.locator('body').innerText();
    expect(joinCardText).not.toContain(RAW_INVITE_CODE);
    expect(joinCardText).not.toContain(TRIP_ID);

    // 2. Click "Create Account to Join" -> request email magic link
    await page.getByRole('button', { name: 'Create Account to Join' }).click();
    await expect(page).toHaveURL(/\/login\?.*mode=signup/);
    await expect(
      page.getByText('Sign in or create an account to join “Kyoto Autumn Escape” with edit access.')
    ).toBeVisible();

    await page.getByLabel('Email Address').fill('collaborator@example.test');
    await page.getByRole('button', { name: 'Continue with Email' }).click();
    await expect(page.getByText('Check your inbox!')).toBeVisible();

    // 3. Complete email OTP / magic-link session on /verify -> returns to /join/[inviteCode] -> joins -> /trip/[id]
    const exp = Math.floor(Date.now() / 1000) + 3600;
    world.currentUser = { ...world.nextAuthUser };
    const accessToken = fakeJwt(INVITEE_ID, 'collaborator@example.test', exp);
    await page.goto(
      `/verify#access_token=${encodeURIComponent(accessToken)}&refresh_token=magic-refresh`
    );

    await expect(page).toHaveURL(`/trip/${TRIP_ID}`);
    await expect(page.getByRole('heading', { name: 'Trip Itinerary' })).toBeVisible();
    await expect(page.getByRole('button', { name: '+ Add Activity' })).toBeVisible();
  });
});
