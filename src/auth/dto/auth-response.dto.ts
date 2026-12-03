import { ApiProperty } from '@nestjs/swagger';
import { UserResponseDto } from '../../users/dto/user-response.dto';
import { AuthResponse } from '../auth.types';

export class AuthResponseDto implements AuthResponse {
  @ApiProperty({
    example:
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2ZjFjMWQyZSJ9.sig',
    description:
      'JWT access token. Send it as "Authorization: Bearer <token>".',
  })
  accessToken!: string;

  @ApiProperty({ type: UserResponseDto })
  user!: UserResponseDto;
}

export class MessageResponseDto {
  @ApiProperty({
    example: 'Logged out. Please delete the access token on the client.',
  })
  message!: string;
}
