import { ApiProperty } from '@nestjs/swagger';
import type { Note } from '../../generated/prisma/client';
import { Paginated } from '../../common/types/paginated';

// Swagger descriptions of what the notes endpoints return.

export class NoteResponseDto implements Note {
  @ApiProperty({
    example: '3a7e1b2c-4d5f-4e6a-8b9c-0d1e2f3a4b5c',
    format: 'uuid',
  })
  id!: string;

  @ApiProperty({ example: 'Shopping list' })
  title!: string;

  @ApiProperty({ example: 'Milk, eggs, bread' })
  content!: string;

  @ApiProperty({ example: 'home', nullable: true, type: String })
  category!: string | null;

  @ApiProperty({ example: false })
  isPinned!: boolean;

  @ApiProperty({ example: '2026-12-03T08:00:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ example: '2026-12-03T08:00:00.000Z' })
  updatedAt!: Date;

  @ApiProperty({
    example: '6f1c1d2e-8b3a-4c1e-9f0a-2d4b5c6e7f80',
    format: 'uuid',
  })
  userId!: string;
}

class PaginationMetaDto {
  @ApiProperty({ example: 23, description: 'Matching notes on all pages' })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 10 })
  limit!: number;

  @ApiProperty({ example: 3 })
  totalPages!: number;
}

export class PaginatedNotesResponseDto implements Paginated<Note> {
  @ApiProperty({ type: [NoteResponseDto] })
  data!: NoteResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
