import { Module } from '@nestjs/common';
import { NotesController } from './notes.controller';
import { NotesService } from './notes.service';

// PrismaService comes from the global PrismaModule; JwtAuthGuard works
// because AuthModule registered the JWT strategy with Passport.
@Module({
  controllers: [NotesController],
  providers: [NotesService],
})
export class NotesModule {}
