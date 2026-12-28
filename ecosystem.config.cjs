// PM2 process configuration for running Nimeth (Next.js + NestJS) on a Hostinger VPS.
// Start with: pm2 start ecosystem.config.cjs && pm2 save
module.exports = {
  apps: [
    {
      name: 'nimeth-api',
      cwd: './apps/api',
      script: 'dist/main.js',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: 4000,
      },
      max_memory_restart: '512M',
    },
    {
      name: 'nimeth-web',
      cwd: './apps/web',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3000 -H 127.0.0.1',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        API_ORIGIN: 'http://127.0.0.1:4000',
      },
      max_memory_restart: '512M',
    },
  ],
};
