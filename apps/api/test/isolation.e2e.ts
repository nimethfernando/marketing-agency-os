/**
 * Live end-to-end isolation test against a running MySQL database.
 * Usage:
 *   1. Ensure MySQL is running and DATABASE_URL is set in apps/api/.env
 *   2. Run `npx -w apps/api prisma db push && npm run db:seed`
 *   3. Run `npm run test:isolation`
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
  // Environment variables may already be provided by the shell
}

async function main() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn'] });
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new PrismaExceptionFilter());
  await app.listen(0, '127.0.0.1');

  const url = await app.getUrl();

  try {
    const login = async (email: string, password: string) => {
      const res = await fetch(`${url}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      assert.equal(res.status, 200, `Login failed for ${email}`);
      const setCookie = res.headers.get('set-cookie') ?? '';
      return setCookie.split(';')[0];
    };

    const req = (cookie: string, path: string, init?: RequestInit) =>
      fetch(`${url}/api${path}`, {
        ...init,
        headers: { Cookie: cookie, 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
      });

    const adminCookie = await login(
      process.env.SEED_ADMIN_EMAIL ?? 'admin@agency.local',
      process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe!2026',
    );
    const liamCookie = await login('liam@agency.local', 'DemoPass!2026');
    const chloeCookie = await login('chloe@agency.local', 'DemoPass!2026');

    const adminCompaniesRes = await req(adminCookie, '/companies');
    const adminCompanies = (await adminCompaniesRes.json()) as { id: string; name: string }[];
    const helios = adminCompanies.find((c) => c.name.includes('Helios'));
    const verve = adminCompanies.find((c) => c.name.includes('Verve'));
    assert.ok(helios && verve, 'Seeded demo companies not found (set SEED_DEMO_DATA=true when seeding)');

    // Liam (Helios) must NOT see Verve
    const liamCompanies = (await (await req(liamCookie, '/companies')).json()) as { id: string }[];
    assert.equal(liamCompanies.some((c) => c.id === verve.id), false);
    const liamVerveRes = await req(liamCookie, `/companies/${verve.id}`);
    assert.equal(liamVerveRes.status, 404);

    // Chloe (Verve) must NOT see Helios
    const chloeHeliosRes = await req(chloeCookie, `/companies/${helios.id}`);
    assert.equal(chloeHeliosRes.status, 404);

    // Liam only sees Helios OEM project, not Helios D2C
    const liamHeliosProjects = (await (await req(liamCookie, `/companies/${helios.id}/projects`)).json()) as {
      name: string;
    }[];
    assert.equal(liamHeliosProjects.length, 1);
    assert.ok(liamHeliosProjects[0].name.includes('OEM'));

    console.log('E2E live isolation checks passed.');
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
