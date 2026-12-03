import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { trim } from '../../common/transformers/trim.transformer';
import { ListNotesQueryDto } from './list-notes-query.dto';

/**
 * GET /api/v1/notes/search?q=keyword
 * Same filters and pagination as the list, but the keyword `q` is required.
 */
export class SearchNotesQueryDto extends ListNotesQueryDto {
  @ApiProperty({ example: 'meeting', description: 'Keyword to search for' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'q (the search keyword) must not be empty' })
  @MaxLength(100)
  q!: string;
}
