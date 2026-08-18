// src/lib/prisma.ts
import { PrismaClient } from '@prisma/client';

/**
 * Sanitizes and normalizes the PostgreSQL connection string for Prisma.
 * Corrects empty host strings in Cloud SQL Unix socket formats:
 * e.g., postgresql://user:pass@/dbname?host=/cloudsql/... -> postgresql://user:pass@127.0.0.1/dbname?host=/cloudsql/...
 */
export function sanitizeDatabaseUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined;
  let url = rawUrl.trim();
  if (!url) return undefined;

  // Fix empty host in Cloud SQL socket URLs
  const emptyHostMatch = url.match(/^(postgres(?:ql)?:\/\/[^:]+:[^@]+@)\/([^?]+.*)$/);
  if (emptyHostMatch) {
    url = `${emptyHostMatch[1]}127.0.0.1/${emptyHostMatch[2]}`;
  }

  const isUnixSocket = url.includes('host=/cloudsql') || url.includes('/var/run/postgresql');
  const isLocal = url.includes('localhost') || url.includes('127.0.0.1');

  // Enforce sslmode=require on remote TCP hosts (unless using local or Cloud SQL unix socket)
  if (!isUnixSocket && !isLocal) {
    if (!url.includes('sslmode=')) {
      url += (url.includes('?') ? '&' : '?') + 'sslmode=require';
    }
  }

  return url;
}

const dbUrl = sanitizeDatabaseUrl(process.env.DATABASE_URL);
if (dbUrl) {
  process.env.DATABASE_URL = dbUrl;
}

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma = globalForPrisma.prisma || new PrismaClient({
  datasources: dbUrl ? { db: { url: dbUrl } } : undefined,
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export async function connectDbWithRetry(retries = 5, delay = 2000): Promise<boolean> {
  for (let i = 0; i < retries; i++) {
    try {
      await prisma.$connect();
      console.log('✅ Database connected successfully');
      return true;
    } catch (err) {
      console.warn(`⚠️ Database connection attempt ${i + 1}/${retries} failed:`, err instanceof Error ? err.message : err);
      await new Promise((res) => setTimeout(res, delay));
    }
  }
  console.error('❌ Database connection failed after maximum retries');
  return false;
}
