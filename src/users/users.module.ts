import { Module } from '@nestjs/common';
import { UsersService } from './users.service';

@Module({
  providers: [UsersService],
  // Exported so AuthModule can inject UsersService.
  exports: [UsersService],
})
export class UsersModule {}
