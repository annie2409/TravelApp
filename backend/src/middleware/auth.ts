// src/middleware/auth.ts
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ConfigurationError, getJwtSecret } from '../lib/env';

export interface AuthRequest extends Request {
  userId?: string;
  userEmail?: string;
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as { userId: string; email: string };
    req.userId = decoded.userId;
    req.userEmail = decoded.email;
    next();
  } catch (err) {
    if (err instanceof ConfigurationError) {
      console.error('Auth configuration error:', err.message);
      return res.status(503).json({ error: 'Authentication is not configured correctly.' });
    }
    res.status(401).json({ error: 'Invalid token' });
  }
}
