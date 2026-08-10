// src/routes/auth.ts
import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { OAuth2Client } from 'google-auth-library';
import { prisma } from '../lib/prisma';
import { ConfigurationError, getJwtSecret, getPrimaryFrontendUrl, getRequiredEnv } from '../lib/env';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

const GoogleAuthSchema = z.object({
  idToken: z.string().min(1),
});

const MagicLinkRequestSchema = z.object({
  email: z.string().email(),
});

const MagicLinkVerifySchema = z.object({
  token: z.string(),
});

class GoogleAuthError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = 'GoogleAuthError';
    this.statusCode = statusCode;
  }
}

function publicUser(user: { id: string; email: string; name: string; avatar: string | null }) {
  return { id: user.id, email: user.email, name: user.name, avatar: user.avatar };
}

function createSessionToken(user: { id: string; email: string }) {
  return jwt.sign(
    { userId: user.id, email: user.email },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

async function getVerifiedGooglePayload(googleClient: OAuth2Client, idToken: string, audience: string) {
  try {
    const ticket = await googleClient.verifyIdToken({ idToken, audience });
    return ticket.getPayload();
  } catch (err: unknown) {
    console.error('[GoogleAuth] Token verification failed:', err instanceof Error ? err.message : err);
    throw new GoogleAuthError('Invalid Google token');
  }
}

function handleAuthRouteError(err: unknown, res: Response, fallbackMessage: string) {
  if (err instanceof z.ZodError) {
    return res.status(400).json({ error: err.errors });
  }

  if (err instanceof ConfigurationError) {
    console.error('Auth configuration error:', err.message);
    return res.status(503).json({ error: 'Authentication is not configured correctly.' });
  }

  if (err instanceof GoogleAuthError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  console.error(`${fallbackMessage}:`, err);
  return res.status(500).json({ error: fallbackMessage });
}

// Google OAuth authentication route
router.post('/google', async (req: Request, res: Response) => {
  try {
    const { idToken } = GoogleAuthSchema.parse(req.body);
    const googleClientId = getRequiredEnv('GOOGLE_CLIENT_ID');
    const googleClient = new OAuth2Client(googleClientId);

    const payload = await getVerifiedGooglePayload(googleClient, idToken, googleClientId);
    if (!payload?.sub || !payload.email) {
      throw new GoogleAuthError('Invalid Google token payload');
    }

    if (!payload.email_verified) {
      throw new GoogleAuthError('Google account email is not verified');
    }

    const email = payload.email.toLowerCase();
    const name = payload.name?.trim() || email.split('@')[0];
    const avatar = payload.picture;
    const googleId = payload.sub;

    let user = await prisma.user.findUnique({ where: { googleId } });
    if (user) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          emailVerified: true,
          avatar: user.avatar || avatar,
        },
      });
    } else {
      user = await prisma.user.findUnique({ where: { email } });
      if (user) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            googleId,
            emailVerified: true,
            avatar: user.avatar || avatar,
          },
        });
      }
    }

    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          googleId,
          emailVerified: true,
          name,
          avatar,
        },
      });
    }

    const token = createSessionToken(user);

    res.json({
      user: publicUser(user),
      token,
    });
  } catch (err: unknown) {
    handleAuthRouteError(err, res, 'Google sign-in failed');
  }
});

// Request magic link route
router.post('/magic-link/request', async (req: Request, res: Response) => {
  try {
    const { email } = MagicLinkRequestSchema.parse(req.body);

    const magicToken = jwt.sign(
      { email, purpose: 'magic-link' },
      getJwtSecret(),
      { expiresIn: '15m' }
    );

    const magicLink = `${getPrimaryFrontendUrl()}/login/verify?token=${magicToken}`;

    console.log(`\n======================================================`);
    console.log(`✉️  MAGIC LINK REQUESTED FOR: ${email}`);
    console.log(`🔗  LINK: ${magicLink}`);
    console.log(`======================================================\n`);

    console.log(`Email Integration Status:`);
    console.log(`- BREVO_API_KEY: ${process.env.BREVO_API_KEY ? 'SET' : 'NOT SET'}`);
    console.log(`- SMTP_HOST: ${process.env.SMTP_HOST || 'NOT SET'}`);
    console.log(`- SMTP_PORT: ${process.env.SMTP_PORT || 'NOT SET'}`);
    console.log(`- SMTP_USER: ${process.env.SMTP_USER || 'NOT SET'}`);
    console.log(`- SMTP_PASS: ${process.env.SMTP_PASS ? 'SET' : 'NOT SET'}`);

    if (process.env.BREVO_API_KEY) {
      console.log(`Using Brevo HTTP API to send email to ${email}`);
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'accept': 'application/json',
          'api-key': process.env.BREVO_API_KEY,
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          sender: {
            name: 'WanderSync',
            email: process.env.SMTP_USER || 'no-reply@wandersync.app'
          },
          to: [{ email }],
          subject: 'Sign in to WanderSync',
          htmlContent: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 12px;">
              <h2 style="color: #2c3a37;">Sign in to WanderSync</h2>
              <p>Click the button below to sign in to your account. This link will expire in 15 minutes.</p>
              <div style="margin: 30px 0;">
                <a href="${magicLink}" style="background-color: #c5aa82; color: #1e1e1e; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Continue to WanderSync</a>
              </div>
              <p style="color: #666; font-size: 12px;">If you didn't request this email, you can safely ignore it.</p>
            </div>
          `
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Brevo API error: ${response.status} - ${errorText}`);
      }
    } else if (process.env.SMTP_HOST) {
      const nodemailer = require('nodemailer');
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: `"WanderSync" <${process.env.SMTP_FROM || 'no-reply@wandersync.app'}>`,
        to: email,
        subject: 'Sign in to WanderSync',
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 12px;">
            <h2 style="color: #2c3a37;">Sign in to WanderSync</h2>
            <p>Click the button below to sign in to your account. This link will expire in 15 minutes.</p>
            <div style="margin: 30px 0;">
              <a href="${magicLink}" style="background-color: #c5aa82; color: #1e1e1e; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Continue to WanderSync</a>
            </div>
            <p style="color: #666; font-size: 12px;">If you didn't request this email, you can safely ignore it.</p>
          </div>
        `,
      });
    }

    res.json({
      success: true,
      message: 'Magic link sent successfully',
    });
  } catch (err: unknown) {
    handleAuthRouteError(err, res, 'Failed to request magic link');
  }
});

// Verify magic link token route
router.post('/magic-link/verify', async (req: Request, res: Response) => {
  try {
    const { token } = MagicLinkVerifySchema.parse(req.body);

    const decoded = jwt.verify(token, getJwtSecret()) as { email: string; purpose?: string };
    if (decoded.purpose !== 'magic-link') {
      return res.status(400).json({ error: 'Invalid token purpose' });
    }

    const email = decoded.email;
    let user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          name: email.split('@')[0],
        },
      });
    }

    const sessionToken = createSessionToken(user);

    res.json({
      user: publicUser(user),
      token: sessionToken,
    });
  } catch (err: unknown) {
    if (err instanceof ConfigurationError) {
      return handleAuthRouteError(err, res, 'Magic link verification failed');
    }

    console.error('Magic link verification error:', err);
    res.status(401).json({ error: 'Invalid or expired magic link' });
  }
});

// Get current user profile
router.get('/me', async (req: Request, res: Response) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as { userId: string };
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, email: true, name: true, avatar: true },
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err: unknown) {
    if (err instanceof ConfigurationError) {
      return handleAuthRouteError(err, res, 'Profile lookup failed');
    }

    res.status(401).json({ error: 'Invalid token' });
  }
});

const ProfileUpdateSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2),
  avatar: z.string().nullable().optional(),
});

// Update user profile
router.put('/profile', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { email, name, avatar } = ProfileUpdateSchema.parse(req.body);

    const existing = await prisma.user.findFirst({
      where: { email, id: { not: req.userId! } },
    });
    if (existing) return res.status(400).json({ error: 'Email already in use' });

    const updated = await prisma.user.update({
      where: { id: req.userId! },
      data: { email, name, avatar },
      select: { id: true, email: true, name: true, avatar: true },
    });

    res.json(updated);
  } catch (err: unknown) {
    handleAuthRouteError(err, res, 'Failed to update profile');
  }
});

export default router;
