import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { trim } from '../../common/transformers/trim.transformer';

/**
 * Query strings are always text ("true", "2"), so each field converts the
 * text to the right type before validation runs.
 *
 * Example: GET /api/v1/notes?category=work&isPinned=true&search=meeting&page=2&limit=5
 */
export class ListNotesQueryDto {
  @ApiPropertyOptional({ example: 'work', description: 'Exact category' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  category?: string;

  // Only the exact strings "true" and "false" are accepted. (A plain
  // Boolean("false") would be true, which is why we do not use that.)
  @ApiPropertyOptional({ type: Boolean, description: 'true or false' })
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsOptional()
  @IsBoolean({ message: 'isPinned must be "true" or "false"' })
  isPinned?: boolean;

  @ApiPropertyOptional({
    example: 'meeting',
    description: 'Case-insensitive text in title or content',
  })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  page: number = 1;

  // Capped at 100 so nobody can ask for millions of rows at once.
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 10 })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 10;
}
