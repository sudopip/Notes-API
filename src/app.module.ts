import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { validateEnv } from './config/env.validation';
import { NotesModule } from './notes/notes.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    // Loads variables from .env into process.env and makes ConfigService
    // available everywhere without re-importing ConfigModule (isGlobal).
    // `validate` checks them at startup (see src/config/env.validation.ts).
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    PrismaModule,
    AuthModule,
    NotesModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
