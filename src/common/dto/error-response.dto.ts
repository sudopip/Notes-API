import { ApiProperty } from '@nestjs/swagger';
import { ErrorResponse } from '../filters/all-exceptions.filter';

// Describes ErrorResponse for Swagger (interfaces are invisible at runtime,
// so Swagger needs a class with decorators).
export class ErrorResponseDto implements ErrorResponse {
  @ApiProperty({ example: 400 })
  statusCode!: number;

  @ApiProperty({ example: 'Bad Request' })
  error!: string;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: ['title must not be empty'],
  })
  message!: string | string[];

  @ApiProperty({ example: '/api/v1/notes' })
  path!: string;

  @ApiProperty({ example: '2026-12-03T08:00:00.000Z' })
  timestamp!: string;
}
