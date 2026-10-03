const DEFAULT_FRONTEND_URL = 'http://localhost:3000';
const PRODUCTION_SECRET_MIN_LENGTH = 16;

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

function trimTrailingSlash(value: string): string {
  return value.trim().replace(/\/$/, '');
}

export function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new ConfigurationError(`${name} is not configured`);
  }
  return value;
}

export function getJwtSecret(): string {
  const secret = getRequiredEnv('JWT_SECRET');
  if (process.env.NODE_ENV === 'production' && secret.length < PRODUCTION_SECRET_MIN_LENGTH) {
    throw new ConfigurationError(`JWT_SECRET must be at least ${PRODUCTION_SECRET_MIN_LENGTH} characters in production`);
  }
  return secret;
}

export function getFrontendOrigins(): string[] {
  const rawOrigins = process.env.FRONTEND_URLS || process.env.FRONTEND_URL || DEFAULT_FRONTEND_URL;
  const origins = rawOrigins
    .split(',')
    .map(trimTrailingSlash)
    .filter(Boolean);

  return Array.from(new Set(origins));
}

export function getPrimaryFrontendUrl(): string {
  return trimTrailingSlash(process.env.FRONTEND_URL || getFrontendOrigins()[0] || DEFAULT_FRONTEND_URL);
}

export function isAllowedOrigin(origin: string, allowedOrigins = getFrontendOrigins()): boolean {
  const trimmed = trimTrailingSlash(origin);
  if (allowedOrigins.includes(trimmed)) return true;
  // Support Vercel deployments and custom domain subdomains automatically
  if (trimmed.endsWith('.vercel.app') || trimmed.endsWith('.hobi.com.au')) return true;
  return false;
}
