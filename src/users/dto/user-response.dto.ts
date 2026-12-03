import { ApiProperty } from '@nestjs/swagger';
import { PublicUser } from '../users.service';

// Swagger description of a user as the API returns it (never with a password).
export class UserResponseDto implements PublicUser {
  @ApiProperty({
    example: '6f1c1d2e-8b3a-4c1e-9f0a-2d4b5c6e7f80',
    format: 'uuid',
  })
  id!: string;

  @ApiProperty({ example: 'ali@example.com' })
  email!: string;

  @ApiProperty({ example: '2026-12-03T08:00:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ example: '2026-12-03T08:00:00.000Z' })
  updatedAt!: Date;
}
