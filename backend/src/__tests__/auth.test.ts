import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockGoogleAuth = {
  verifyIdToken: jest.fn(),
};

jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => mockGoogleAuth),
}));

jest.mock('../lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  },
}));

import { prisma } from '../lib/prisma';
import authRoutes from '../routes/auth';

type GooglePayload = {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
};

type TestUser = {
  id: string;
  email: string;
  name: string;
  avatar: string | null;
  googleId?: string | null;
  emailVerified?: boolean;
  passwordHash?: string | null;
};

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  return app;
}

function mockGooglePayload(payload: GooglePayload | undefined) {
  mockGoogleAuth.verifyIdToken.mockResolvedValue({
    getPayload: () => payload,
  });
}

function testUser(overrides: Partial<TestUser> = {}): TestUser {
  return {
    id: 'user-1',
    email: 'traveler@example.com',
    name: 'Test Traveler',
    avatar: null,
    googleId: null,
    emailVerified: false,
    passwordHash: null,
    ...overrides,
  };
}

const app = buildApp();
const mockUser = prisma.user as jest.Mocked<typeof prisma.user>;
const originalEnv = process.env;

beforeEach(() => {
  jest.clearAllMocks();
  process.env = {
    ...originalEnv,
    GOOGLE_CLIENT_ID: 'google-client-id.apps.googleusercontent.com',
    JWT_SECRET: 'test-secret-with-at-least-32-characters',
    NODE_ENV: 'test',
  };
});

afterAll(() => {
  process.env = originalEnv;
});

describe('POST /api/auth/google', () => {
  it('returns 400 when the id token is missing', async () => {
    const res = await request(app).post('/api/auth/google').send({});

    expect(res.status).toBe(400);
    expect(mockGoogleAuth.verifyIdToken).not.toHaveBeenCalled();
  });

  it('returns 503 when the Google client ID is not configured', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    delete process.env.GOOGLE_CLIENT_ID;

    try {
      const res = await request(app)
        .post('/api/auth/google')
        .send({ idToken: 'google-id-token' });

      expect(res.status).toBe(503);
      expect(res.body.error).toBe('Authentication is not configured correctly.');
      expect(mockGoogleAuth.verifyIdToken).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  it('returns 401 when Google rejects the token', async () => {
    mockGoogleAuth.verifyIdToken.mockRejectedValue(new Error('bad token'));

    const res = await request(app)
      .post('/api/auth/google')
      .send({ idToken: 'bad-google-id-token' });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid Google token');
  });

  it('returns 401 when the Google email is not verified', async () => {
    mockGooglePayload({
      sub: 'google-user-1',
      email: 'traveler@example.com',
      email_verified: false,
    });

    const res = await request(app)
      .post('/api/auth/google')
      .send({ idToken: 'google-id-token' });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Google account email is not verified');
  });

  it('creates a new user and returns a WanderSync session token', async () => {
    mockGooglePayload({
      sub: 'google-user-1',
      email: 'Traveler@Example.com',
      email_verified: true,
      name: 'Test Traveler',
      picture: 'https://example.com/avatar.png',
    });
    (mockUser.findUnique as jest.Mock).mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    (mockUser.create as jest.Mock).mockResolvedValue(testUser({
      email: 'traveler@example.com',
      googleId: 'google-user-1',
      emailVerified: true,
      avatar: 'https://example.com/avatar.png',
    }));

    const res = await request(app)
      .post('/api/auth/google')
      .send({ idToken: 'google-id-token' });

    expect(res.status).toBe(200);
    expect(mockGoogleAuth.verifyIdToken).toHaveBeenCalledWith({
      idToken: 'google-id-token',
      audience: 'google-client-id.apps.googleusercontent.com',
    });
    expect(mockUser.create).toHaveBeenCalledWith({
      data: {
        email: 'traveler@example.com',
        googleId: 'google-user-1',
        emailVerified: true,
        name: 'Test Traveler',
        avatar: 'https://example.com/avatar.png',
      },
    });
    expect(res.body.user).toEqual({
      id: 'user-1',
      email: 'traveler@example.com',
      name: 'Test Traveler',
      avatar: 'https://example.com/avatar.png',
    });
    expect(typeof res.body.token).toBe('string');
    expect(jwt.verify(res.body.token, process.env.JWT_SECRET as string)).toMatchObject({
      userId: 'user-1',
      email: 'traveler@example.com',
    });
  });

  it('links an existing email user to the Google account', async () => {
    const existingUser = testUser({ id: 'user-2', email: 'traveler@example.com' });
    const linkedUser = testUser({
      id: 'user-2',
      email: 'traveler@example.com',
      googleId: 'google-user-2',
      emailVerified: true,
      avatar: 'https://example.com/google-avatar.png',
    });

    mockGooglePayload({
      sub: 'google-user-2',
      email: 'traveler@example.com',
      email_verified: true,
      name: 'Test Traveler',
      picture: 'https://example.com/google-avatar.png',
    });
    (mockUser.findUnique as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(existingUser);
    (mockUser.update as jest.Mock).mockResolvedValue(linkedUser);

    const res = await request(app)
      .post('/api/auth/google')
      .send({ idToken: 'google-id-token' });

    expect(res.status).toBe(200);
    expect(mockUser.update).toHaveBeenCalledWith({
      where: { id: 'user-2' },
      data: {
        googleId: 'google-user-2',
        emailVerified: true,
        avatar: 'https://example.com/google-avatar.png',
      },
    });
    expect(res.body.user.id).toBe('user-2');
  });
});
