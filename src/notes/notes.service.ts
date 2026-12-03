import { Injectable, NotFoundException } from '@nestjs/common';
import { Note, Prisma } from '../generated/prisma/client';
import { Paginated } from '../common/types/paginated';
import { PrismaService } from '../prisma/prisma.service';
import { CreateNoteDto } from './dto/create-note.dto';
import { ListNotesQueryDto } from './dto/list-notes-query.dto';
import { UpdateNoteDto } from './dto/update-note.dto';

/**
 * All note logic lives here. OWNERSHIP RULE: every query includes the
 * current user's id in its `where`, so a user can never read, change or
 * delete someone else's note, no matter what the controller does.
 *
 * A note that exists but belongs to another user gets the same 404 as a
 * note that does not exist, so users cannot discover other users' note ids.
 */
@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, dto: CreateNoteDto): Promise<Note> {
    return this.prisma.note.create({
      // userId comes from the token, never from the request body.
      data: { ...dto, userId },
    });
  }

  /**
   * The current user's notes, filtered and paginated.
   * Order: pinned first, then newest first.
   * Used by both GET /notes (?search=) and GET /notes/search (?q=).
   */
  async findAll(
    userId: string,
    query: ListNotesQueryDto,
  ): Promise<Paginated<Note>> {
    const { category, isPinned, search, page, limit } = query;

    // Build the WHERE clause step by step. userId is ALWAYS included.
    const where: Prisma.NoteWhereInput = { userId };
    if (category !== undefined) {
      where.category = category;
    }
    if (isPinned !== undefined) {
      where.isPinned = isPinned;
    }
    if (search !== undefined) {
      // ILIKE '%search%' on title OR content, ignoring upper/lower case.
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { content: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Run the page query and the count together in one transaction,
    // so `total` and `data` describe the same moment.
    const [data, total] = await this.prisma.$transaction([
      this.prisma.note.findMany({
        where,
        // id as a final tie-breaker keeps the order stable between pages.
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit, // page 1 skips 0, page 2 skips `limit`, ...
        take: limit,
      }),
      this.prisma.note.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(userId: string, id: string): Promise<Note> {
    const note = await this.prisma.note.findFirst({ where: { id, userId } });
    if (!note) {
      throw this.notFound(id);
    }
    return note;
  }

  async update(userId: string, id: string, dto: UpdateNoteDto): Promise<Note> {
    try {
      // `where: { id, userId }` matches only if this user owns the note.
      return await this.prisma.note.update({
        where: { id, userId },
        data: dto,
      });
    } catch (error) {
      throw this.mapNotFound(error, id);
    }
  }

  async remove(userId: string, id: string): Promise<void> {
    try {
      await this.prisma.note.delete({ where: { id, userId } });
    } catch (error) {
      throw this.mapNotFound(error, id);
    }
  }

  private notFound(id: string): NotFoundException {
    return new NotFoundException(`Note with id "${id}" was not found`);
  }

  // Prisma throws P2025 when update/delete finds no matching row.
  private mapNotFound(error: unknown, id: string): unknown {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2025'
    ) {
      return this.notFound(id);
    }
    return error;
  }
}
