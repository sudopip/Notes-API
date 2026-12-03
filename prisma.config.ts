// Prisma CLI configuration (used by `prisma migrate`, `prisma generate`, ...).
// The CLI does not read .env by itself, so we load it with dotenv.
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Not required for `prisma generate`, so a missing value does not break npm install.
    url: process.env.DATABASE_URL,
  },
});
