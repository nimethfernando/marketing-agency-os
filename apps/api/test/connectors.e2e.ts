/**
 * Live E2E verification of Website Connections across all 5 portfolio projects
 * (Avora Bank, Avora Innovations, Ditya Group, GBN Circle, Avora Library)
 * plus cross-workspace isolation against the live MySQL DB.
 */
import assert from 'node:assert/strict';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { AppModule } from '../src/app.module';
import { PrismaExceptionFilter } from '../src/common/prisma-exception.filter';

try {
  process.loadEnvFile();
} catch {
  // Environment variables already provided by caller
}

async function main() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn'] });
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new PrismaExceptionFilter());
  await app.listen(0, '127.0.0.1');

  const base = await app.getUrl();

  try {
    const login = async (email: string, password: string) => {
      const res = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      assert.equal(res.status, 200, `Login failed for ${email}`);
      return (res.headers.get('set-cookie') ?? '').split(';')[0];
    };

    const api = async (cookie: string, path: string, init?: RequestInit) => {
      const res = await fetch(`${base}/api${path}`, {
        ...init,
        headers: { Cookie: cookie, 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
      });
      const text = await res.text();
      let json: unknown = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        json = text;
      }
      return { status: res.status, json };
    };

    const adminCookie = await login(
      process.env.SEED_ADMIN_EMAIL ?? 'admin@agency.local',
      process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe!2026',
    );
    const liamCookie = await login('liam@agency.local', 'DemoPass!2026');
    const chloeCookie = await login('chloe@agency.local', 'DemoPass!2026');

    const { status: listStatus, json: conns } = await api(adminCookie, '/connectors');
    assert.equal(listStatus, 200);
    assert.ok(Array.isArray(conns), 'Expected array from /api/connectors');

    const expectedTypes = ['AVORA_BANK', 'AVORA_INNOVATIONS', 'DITYA_GROUP', 'GBN_CIRCLE', 'AVORA_LIBRARY'];
    for (const pt of expectedTypes) {
      assert.ok(
        conns.some((c: { platformType: string }) => c.platformType === pt),
        `Missing seeded WebsiteConnection for ${pt}`,
      );
    }

    // Strict isolation: Liam & Chloe must see 0 portfolio connections & get 404 on project connector endpoints
    for (const memberCookie of [liamCookie, chloeCookie]) {
      const { status, json: mConns } = await api(memberCookie, '/connectors');
      assert.equal(status, 200);
      assert.equal(
        (mConns as { platformType: string }[]).some((c) => expectedTypes.includes(c.platformType)),
        false,
        'Team member leaked portfolio website connections',
      );
    }

    for (const c of conns as {
      id: string;
      name: string;
      platformType: string;
      projectId: string;
      siteUrl: string;
    }[]) {
      if (!expectedTypes.includes(c.platformType)) continue;
      const blocked = await api(liamCookie, `/projects/${c.projectId}/connectors`);
      assert.equal(blocked.status, 404, `Liam should get 404 on ${c.name}`);

      const testRes = await api(adminCookie, `/projects/${c.projectId}/connectors/${c.id}/test`, {
        method: 'POST',
      });
      const syncRes = await api(adminCookie, `/projects/${c.projectId}/connectors/${c.id}/sync-content`, {
        method: 'POST',
      });
      const linksRes = await api(adminCookie, `/projects/${c.projectId}/connectors/${c.id}/verify-links`, {
        method: 'POST',
        body: JSON.stringify({ recordAuditFindings: false, maxPostsToCheck: 6 }),
      });

      const snap = (testRes.json as { snapshot?: Record<string, unknown>; connection?: { status?: string } } | null) ?? {};
      const syncData = (syncRes.json as { syncedCount?: number; errors?: string[] } | null) ?? {};
      const linkData =
        (linksRes.json as {
          totalChecked?: number;
          brokenCount?: number;
          issueCount?: number;
          checks?: { sourceType: string; testedUrl: string; httpStatus: number | null; isBroken: boolean; isMismatched: boolean; issueDetail: string | null }[];
        } | null) ?? {};

      console.log(`\n=== ${c.platformType} (${c.siteUrl}) ===`);
      console.log('TEST:', JSON.stringify({ httpStatus: testRes.status, status: snap.connection?.status, snapshot: snap.snapshot }));
      console.log('SYNC:', JSON.stringify({ httpStatus: syncRes.status, syncedCount: syncData.syncedCount, errors: syncData.errors }));
      console.log('LINKS:', JSON.stringify({
        httpStatus: linksRes.status,
        totalChecked: linkData.totalChecked,
        brokenCount: linkData.brokenCount,
        issueCount: linkData.issueCount,
        flagged: (linkData.checks ?? []).filter((x) => x.isBroken || x.isMismatched).slice(0, 8),
      }));
    }
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
