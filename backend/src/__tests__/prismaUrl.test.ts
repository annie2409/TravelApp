// backend/src/__tests__/prismaUrl.test.ts
import { sanitizeDatabaseUrl } from '../lib/prisma';

describe('sanitizeDatabaseUrl', () => {
  it('returns undefined for empty input', () => {
    expect(sanitizeDatabaseUrl(undefined)).toBeUndefined();
    expect(sanitizeDatabaseUrl('')).toBeUndefined();
    expect(sanitizeDatabaseUrl('   ')).toBeUndefined();
  });

  it('fixes empty host in Google Cloud SQL Unix socket URLs', () => {
    const cloudSqlUrl = 'postgresql://postgres:secretPass@/wandersync?host=/cloudsql/project-id:region:instance';
    const sanitized = sanitizeDatabaseUrl(cloudSqlUrl);
    expect(sanitized).toBe('postgresql://postgres:secretPass@127.0.0.1/wandersync?host=/cloudsql/project-id:region:instance');
  });

  it('appends sslmode=require to remote TCP databases', () => {
    const neonUrl = 'postgresql://user:pass@ep-xyz.australia-southeast1.aws.neon.tech/wandersync';
    const sanitized = sanitizeDatabaseUrl(neonUrl);
    expect(sanitized).toBe('postgresql://user:pass@ep-xyz.australia-southeast1.aws.neon.tech/wandersync?sslmode=require');
  });

  it('preserves existing sslmode on remote databases', () => {
    const customUrl = 'postgresql://user:pass@db.example.com:5432/wandersync?sslmode=verify-full';
    const sanitized = sanitizeDatabaseUrl(customUrl);
    expect(sanitized).toBe('postgresql://user:pass@db.example.com:5432/wandersync?sslmode=verify-full');
  });

  it('preserves localhost development URLs without sslmode', () => {
    const localUrl = 'postgresql://postgres:postgres@localhost:5432/wandersync';
    const sanitized = sanitizeDatabaseUrl(localUrl);
    expect(sanitized).toBe('postgresql://postgres:postgres@localhost:5432/wandersync');
  });
});
