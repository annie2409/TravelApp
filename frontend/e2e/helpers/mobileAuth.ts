import fs from 'fs';
import path from 'path';
import type { Page, Route } from '@playwright/test';

/** Load frontend/.env.local into process.env when present (local test:ui). */
export function loadFrontendEnvLocal(): void {
  try {
    const envPath = path.join(__dirname, '..', '..', '.env.local');
    const text = fs.readFileSync(envPath, 'utf8');
    for (const line of text.split('\n')) {
      if (!line || line.trim().startsWith('#')) continue;
      const i = line.indexOf('=');
      if (i < 0) continue;
      const key = line.slice(0, i).trim();
      let value = line.slice(i + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = value;
    }
  } catch {
    // CI uses workflow env; missing .env.local is fine.
  }
}

export const MOBILE_VIEWPORT = { width: 390, height: 844 } as const;
export const MOBILE_WIDE_VIEWPORT = { width: 430, height: 932 } as const;

export const FIXTURE_USER_ID = '11111111-1111-4111-8111-111111111111';
export const FIXTURE_TRIP_ID = '22222222-2222-4222-8222-222222222222';

const profile = {
  id: FIXTURE_USER_ID,
  email: 'mobile-layout@example.test',
  name: 'Mobile Layout',
  avatar: null as string | null,
};

const trip = {
  id: FIXTURE_TRIP_ID,
  name: 'Tokyo Spring Adventure With A Rather Long Title',
  description: 'Cherry blossoms',
  destination: 'Tokyo, Japan',
  startDate: '2026-04-01',
  endDate: '2026-04-10',
  inviteCode: 'TOK123',
  shareToken: 'SHARE-TOK-123',
  ownerId: FIXTURE_USER_ID,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-02T00:00:00Z',
  owner: profile,
  members: [
    {
      id: 'm1',
      tripId: FIXTURE_TRIP_ID,
      userId: FIXTURE_USER_ID,
      role: 'OWNER',
      user: profile,
    },
  ],
  itineraryItems: [{ count: 3 }],
  messages: [{ count: 2 }],
};

const items = [
  {
    id: 'item-1',
    tripId: FIXTURE_TRIP_ID,
    title: 'Senso-ji Temple',
    category: 'Attraction',
    status: 'Planned',
    dayIndex: 0,
    order: 0,
    startTime: '09:00',
    endTime: '11:00',
    location: 'Asakusa, Tokyo',
    lat: 35.7148,
    lng: 139.7967,
    placeId: null,
    notes: 'Go early',
    createdById: FIXTURE_USER_ID,
    createdBy: profile,
    date: '2026-04-01',
  },
  {
    id: 'item-2',
    tripId: FIXTURE_TRIP_ID,
    title: 'Ichiran Ramen',
    category: 'Food',
    status: 'Booked',
    dayIndex: 0,
    order: 1,
    startTime: '12:00',
    endTime: '13:00',
    location: 'Shibuya',
    lat: 35.6595,
    lng: 139.7004,
    placeId: null,
    notes: '',
    createdById: FIXTURE_USER_ID,
    createdBy: profile,
    date: '2026-04-01',
  },
  {
    id: 'item-3',
    tripId: FIXTURE_TRIP_ID,
    title: 'TeamLab Planets',
    category: 'Attraction',
    status: 'Planned',
    dayIndex: 1,
    order: 0,
    startTime: '14:00',
    endTime: '17:00',
    location: 'Toyosu',
    lat: 35.649,
    lng: 139.79,
    placeId: null,
    notes: '',
    createdById: FIXTURE_USER_ID,
    createdBy: profile,
    date: '2026-04-02',
  },
];

const places = [
  {
    id: 'place-1',
    name: 'Tsukiji Outer Market',
    address: 'Tokyo',
    notes: [
      {
        id: 'n1',
        body: 'Try tamago',
        sourceUrl: null,
        placeId: 'place-1',
        userId: FIXTURE_USER_ID,
        createdAt: '2026-01-01T00:00:00Z',
      },
    ],
    tags: [],
    updatedAt: '2026-01-01T00:00:00Z',
    createdAt: '2026-01-01T00:00:00Z',
    userId: FIXTURE_USER_ID,
    lat: null,
    lng: null,
    googlePlaceId: null,
  },
];

function b64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function fakeAccessToken(exp: number): string {
  return `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({
    sub: FIXTURE_USER_ID,
    email: profile.email,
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

function json(data: unknown, status = 200) {
  return {
    status,
    contentType: 'application/json',
    body: JSON.stringify(data),
  };
}

async function fulfillApi(route: Route): Promise<void> {
  const request = route.request();
  const url = new URL(request.url());

  if (url.pathname.startsWith('/auth/v1/')) {
    if (url.pathname.endsWith('/user')) {
      return route.fulfill(
        json({
          id: FIXTURE_USER_ID,
          email: profile.email,
          role: 'authenticated',
          aud: 'authenticated',
        })
      );
    }
    if (url.pathname.includes('/token')) {
      const exp = Math.floor(Date.now() / 1000) + 3600;
      return route.fulfill(
        json({
          access_token: fakeAccessToken(exp),
          refresh_token: 'refresh-token',
          expires_in: 3600,
          token_type: 'bearer',
          user: { id: FIXTURE_USER_ID, email: profile.email },
        })
      );
    }
    return route.fulfill(json({}));
  }

  if (url.pathname.startsWith('/rest/v1/')) {
    const p = url.pathname;
    if (p.endsWith('/rpc/my_profile')) return route.fulfill(json([profile]));
    if (p.endsWith('/rpc/ensure_want_to_go_list')) {
      return route.fulfill(json('list-want-to-go'));
    }
    if (p.endsWith('/rpc/unread_trip_comments')) return route.fulfill(json([]));
    if (p.endsWith('/rpc/list_trip_join_requests')) return route.fulfill(json([]));
    if (p.includes('/rpc/')) return route.fulfill(json(null));
    if (p.includes('/trips')) {
      const idEq = url.searchParams.get('id');
      if (idEq?.startsWith('eq.')) return route.fulfill(json(trip));
      return route.fulfill(json([trip]));
    }
    if (p.includes('/itinerary_items')) {
      if (request.method() === 'POST') {
        const body = (request.postDataJSON?.() ?? {}) as Record<string, unknown>;
        return route.fulfill(
          json(
            {
              id: `created-${Date.now()}`,
              tripId: FIXTURE_TRIP_ID,
              createdById: FIXTURE_USER_ID,
              createdBy: profile,
              createdAt: '2026-04-01T00:00:00Z',
              updatedAt: '2026-04-01T00:00:00Z',
              dayIndex: 0,
              order: items.length,
              category: 'Attraction',
              status: 'Planned',
              ...body,
            },
            201
          )
        );
      }
      return route.fulfill(json(items));
    }
    if (p.includes('/messages')) return route.fulfill(json([]));
    if (p.includes('/suggestions')) return route.fulfill(json([]));
    if (p.includes('/notifications')) return route.fulfill(json([]));
    if (p.includes('/places')) return route.fulfill(json(places));
    if (p.includes('/place_lists')) {
      return route.fulfill(
        json([
          {
            id: 'list-want-to-go',
            userId: FIXTURE_USER_ID,
            name: 'Want to go',
            createdAt: '2026-01-01T00:00:00Z',
            updatedAt: '2026-01-01T00:00:00Z',
            items: [{ count: 1 }],
          },
        ])
      );
    }
    if (p.includes('/trip_members')) return route.fulfill(json(trip.members));
    if (p.includes('/trip_comments')) return route.fulfill(json([]));
    return route.fulfill(json([]));
  }

  return route.abort();
}

/** Offline-friendly network policy used by existing Playwright suites. */
export async function installOfflineAppShell(page: Page, baseURL: string | undefined) {
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (baseURL && url.origin === new URL(baseURL).origin) return route.continue();
    if (url.pathname.startsWith('/auth/v1/') || url.pathname.startsWith('/rest/v1/')) {
      return fulfillApi(route);
    }
    if (url.hostname.includes('fontshare') || url.hostname.includes('fonts.')) {
      return route.continue();
    }
    return route.abort();
  });
}

/** Seed a Supabase session and mock Auth/REST so authenticated shells render. */
export async function installMockedSession(page: Page, baseURL: string | undefined) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const access = fakeAccessToken(exp);
  const storageKey = supabaseStorageKey();

  await page.addInitScript(
    ({ storageKey: key, session }) => {
      localStorage.setItem(key, JSON.stringify(session));
    },
    {
      storageKey,
      session: {
        access_token: access,
        refresh_token: 'refresh-token',
        expires_at: exp,
        expires_in: 3600,
        token_type: 'bearer',
        user: {
          id: FIXTURE_USER_ID,
          email: profile.email,
          aud: 'authenticated',
          role: 'authenticated',
          app_metadata: {},
          user_metadata: { name: profile.name },
        },
      },
    }
  );

  await installOfflineAppShell(page, baseURL);
}

export async function assertNoHorizontalOverflow(page: Page) {
  const metrics = await page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    const scrollWidth = Math.max(doc.scrollWidth, body.scrollWidth);
    const clientWidth = doc.clientWidth;
    const offenders: string[] = [];
    const walk = (el: Element) => {
      if (!(el instanceof HTMLElement)) return;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return;
      // Intentional horizontal scroll regions (filter chips, etc.)
      if (style.overflowX === 'auto' || style.overflowX === 'scroll') return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      if (rect.right > clientWidth + 1 && rect.left < clientWidth) {
        const cls = (el.className || '').toString().slice(0, 80);
        offenders.push(`${el.tagName.toLowerCase()}.${cls} right=${Math.round(rect.right)}`);
      }
      for (const child of el.children) walk(child);
    };
    walk(body);
    return { scrollWidth, clientWidth, overflowPx: scrollWidth - clientWidth, offenders };
  });

  if (metrics.overflowPx > 1 || metrics.offenders.length > 0) {
    throw new Error(
      `Horizontal overflow at ${metrics.clientWidth}px: scrollWidth=${metrics.scrollWidth}, offenders=${metrics.offenders.slice(0, 8).join(' | ')}`
    );
  }
}

export async function assertVisibleInViewport(
  page: Page,
  locator: ReturnType<Page['getByRole']>
) {
  await locator.first().waitFor({ state: 'visible' });
  const box = await locator.first().boundingBox();
  if (!box) throw new Error('Expected control to have a layout box');
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('Missing viewport');
  if (box.x + box.width < 0 || box.x > viewport.width) {
    throw new Error('Primary control is horizontally outside the viewport');
  }
  if (box.y + box.height < 0 || box.y > viewport.height) {
    throw new Error('Primary control is vertically outside the first viewport');
  }
}
