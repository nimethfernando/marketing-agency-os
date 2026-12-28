# Deploying Nimeth on Hostinger

This project uses **Next.js (React)** for the frontend (`apps/web`), **NestJS (Node.js + TypeScript + Prisma)** for the backend API (`apps/api`), and **MySQL 8 / MariaDB 10.6+** for the database.

---

## Option A (Recommended): Everything on Hostinger VPS

Running Next.js, the NestJS API, and MySQL on the **same Hostinger VPS** gives the lowest latency, simplest networking (`127.0.0.1`), and full control over `httpOnly` auth cookies behind Nginx HTTPS.

### 1. Prepare the VPS (Ubuntu 24.04)

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git nginx mysql-server

# Install Node.js 22 LTS + PM2
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
```

### 2. Create the MySQL Database

```bash
sudo mysql
```

```sql
CREATE DATABASE agency_os CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'agency'@'127.0.0.1' IDENTIFIED BY 'REPLACE_WITH_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON agency_os.* TO 'agency'@'127.0.0.1';
FLUSH PRIVILEGES;
EXIT;
```

*(Note: Prisma runs shadow/alter queries during `prisma migrate dev`, whereas in production you use `prisma migrate deploy` or `prisma db push` — `GRANT ALL PRIVILEGES ON agency_os.*` is sufficient for `prisma migrate deploy`.)*

### 3. Deploy the Code & Configure `.env`

```bash
git clone <your-repo-url> /var/www/nimeth
cd /var/www/nimeth
npm ci
```

Create `/var/www/nimeth/apps/api/.env`:

```env
DATABASE_URL="mysql://agency:REPLACE_WITH_STRONG_PASSWORD@127.0.0.1:3306/agency_os"
PORT=4000
HOST=127.0.0.1
NODE_ENV=production
WEB_ORIGIN=https://agency.yourdomain.com
JWT_SECRET=<output of: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))">
JWT_TTL_SECONDS=43200
COOKIE_SECURE=true
SEED_ADMIN_EMAIL=admin@yourdomain.com
SEED_ADMIN_PASSWORD=REPLACE_WITH_STRONG_ADMIN_PASSWORD
SEED_ADMIN_NAME=Agency Admin
SEED_DEMO_DATA=false
```

Create `/var/www/nimeth/apps/web/.env.local`:

```env
API_ORIGIN=http://127.0.0.1:4000
NEXT_PUBLIC_API_URL=
```

### 4. Push Schema, Seed First Admin & Build

```bash
cd /var/www/nimeth
npx -w apps/api prisma db push
npm run db:seed
npm run build
```

### 5. Start with PM2 & Configure Nginx + SSL

```bash
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

Copy `deploy/nginx.conf.example` to `/etc/nginx/sites-available/nimeth`, set your domain name, enable it, and issue HTTPS with Certbot:

```bash
sudo cp deploy/nginx.conf.example /etc/nginx/sites-available/nimeth
sudo ln -s /etc/nginx/sites-available/nimeth /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d agency.yourdomain.com
```

---

## Option B: Hostinger Shared Database (hPanel MySQL) + Hostinger VPS

If you want to use a **Hostinger hPanel MySQL database** while hosting the Node/Next apps on your Hostinger VPS:

1. In Hostinger **hPanel → Databases → Management**, create a MySQL database and user.
2. In **hPanel → Databases → Remote MySQL**, allow your **Hostinger VPS IPv4 address** (never allow `%` wildcard in production).
3. Copy the Hostinger MySQL hostname (e.g. `srv123.hstgr.io`) and set `DATABASE_URL` in `apps/api/.env`:

   ```env
   DATABASE_URL="mysql://u123456_agency:STRONG_PASSWORD@srv123.hstgr.io:3306/u123456_agency_os"
   ```

4. Run `npx -w apps/api prisma db push && npm run db:seed` from the VPS.

> **Recommendation:** Option A (MySQL directly on your Hostinger VPS) is faster (sub-millisecond local socket/loopback vs. external network hop) and avoids shared-hosting connection limits.

---

## Option C: Hostinger Node.js Web Hosting (hPanel) + VPS Backend

Because Next.js and NestJS communicate over `/api/*`, if you host the Next.js frontend on a separate Hostinger plan from the VPS backend:
- Set `API_ORIGIN=https://api.yourdomain.com` in `apps/web/.env.local` (or `NEXT_PUBLIC_API_URL=https://api.yourdomain.com`).
- Set `WEB_ORIGIN=https://app.yourdomain.com` and `COOKIE_DOMAIN=.yourdomain.com` + `COOKIE_SECURE=true` in `apps/api/.env` so the `httpOnly` auth cookie works across subdomains.
- Keeping Next.js and NestJS behind the **same domain via Nginx** (Option A) avoids all cross-origin cookie headaches.
