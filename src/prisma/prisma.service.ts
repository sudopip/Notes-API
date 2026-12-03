import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

/**
 * PrismaService is the single place the app talks to the database.
 *
 * It *is* a PrismaClient (it extends it), so other services can inject it
 * and call e.g. `this.prisma.note.findMany(...)` with full type safety.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(config: ConfigService) {
    // Prisma 7 connects through a "driver adapter"; for PostgreSQL that is
    // PrismaPg, which uses the `pg` driver under the hood.
    const adapter = new PrismaPg({
      connectionString: config.getOrThrow<string>('DATABASE_URL'),
    });
    super({ adapter });
  }

  // Open the connection when the app starts, so a wrong DATABASE_URL fails fast.
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  // Close the connection cleanly when the app shuts down (and after tests).
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
