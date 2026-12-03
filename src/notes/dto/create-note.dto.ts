import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { trim } from '../../common/transformers/trim.transformer';

export class CreateNoteDto {
  @ApiProperty({ example: 'Shopping list', maxLength: 200 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'title must not be empty' })
  @MaxLength(200)
  title!: string;

  @ApiProperty({ example: 'Milk, eggs, bread', maxLength: 20000 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'content must not be empty' })
  @MaxLength(20000)
  content!: string;

  @ApiPropertyOptional({
    example: 'home',
    maxLength: 50,
    nullable: true,
    description: 'Send null in PATCH to remove the category',
  })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'category must not be empty (omit it or send null)' })
  @MaxLength(50)
  category?: string | null;

  // Must be a real JSON boolean (true/false), not the string "true".
  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  isPinned?: boolean;
}
