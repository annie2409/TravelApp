// src/lib/prisma.ts
import { PrismaClient } from '@prisma/client';

function getSanitizedDatabaseUrl(): string | undefined {
  let url = process.env.DATABASE_URL?.trim();
  if (!url) return undefined;

  // Ensure SSL and connection pool timeouts for remote cloud PostgreSQL instances
  if (!url.includes('localhost') && !url.includes('127.0.0.1')) {
    if (!url.includes('sslmode=')) {
      url += (url.includes('?') ? '&' : '?') + 'sslmode=require';
    }
    if (!url.includes('connection_limit=')) {
      url += '&connection_limit=5&pool_timeout=20';
    }
  }
  return url;
}

const dbUrl = getSanitizedDatabaseUrl();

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
