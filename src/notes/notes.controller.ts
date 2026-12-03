import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import type { Paginated } from '../common/types/paginated';
import type { Note } from '../generated/prisma/client';
import { CreateNoteDto } from './dto/create-note.dto';
import { ListNotesQueryDto } from './dto/list-notes-query.dto';
import {
  NoteResponseDto,
  PaginatedNotesResponseDto,
} from './dto/note-response.dto';
import { SearchNotesQueryDto } from './dto/search-notes-query.dto';
import { UpdateNoteDto } from './dto/update-note.dto';
import { NotesService } from './notes.service';

// Every route here needs a valid access token (guard on the whole class).
// The controller passes the current user's id to the service; the service
// enforces ownership.
// Swagger: every route needs the token and may answer 401.
@ApiTags('Notes')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  type: ErrorResponseDto,
  description: 'Missing, invalid or expired token',
})
@Controller('notes')
@UseGuards(JwtAuthGuard)
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  // POST /api/v1/notes -> 201
  @Post()
  @ApiOperation({ summary: 'Create a note' })
  @ApiCreatedResponse({ type: NoteResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Invalid body',
  })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateNoteDto,
  ): Promise<Note> {
    return this.notesService.create(user.id, dto);
  }

  // GET /api/v1/notes?category=&isPinned=&search=&page=&limit=
  @Get()
  @ApiOperation({
    summary: 'List my notes',
    description: 'Pinned first, then newest. Supports filters and pagination.',
  })
  @ApiOkResponse({ type: PaginatedNotesResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Invalid query parameter',
  })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListNotesQueryDto,
  ): Promise<Paginated<Note>> {
    return this.notesService.findAll(user.id, query);
  }

  // GET /api/v1/notes/search?q=keyword (+ the same filters and pagination)
  // Must be declared BEFORE ':id', otherwise Nest would treat "search" as an id.
  @Get('search')
  @ApiOperation({
    summary: 'Search my notes by title or content',
    description: 'Case-insensitive. Accepts the same filters as the list.',
  })
  @ApiOkResponse({ type: PaginatedNotesResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'q is missing or a query parameter is invalid',
  })
  search(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: SearchNotesQueryDto,
  ): Promise<Paginated<Note>> {
    const { q, ...filters } = query;
    return this.notesService.findAll(user.id, { ...filters, search: q });
  }

  // GET /api/v1/notes/:id. ParseUUIDPipe returns 400 for a malformed id.
  @Get(':id')
  @ApiOperation({ summary: 'Get one of my notes' })
  @ApiOkResponse({ type: NoteResponseDto })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'id is not a UUID',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Note does not exist or belongs to another user',
  })
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Note> {
    return this.notesService.findOne(user.id, id);
  }

  // PATCH /api/v1/notes/:id -> change only the fields that were sent
  @Patch(':id')
  @ApiOperation({ summary: 'Update some fields of one of my notes' })
  @ApiOkResponse({ type: NoteResponseDto })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'id is not a UUID, or invalid body',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Note does not exist or belongs to another user',
  })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateNoteDto,
  ): Promise<Note> {
    return this.notesService.update(user.id, id, dto);
  }

  // DELETE /api/v1/notes/:id -> 204 No Content
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete one of my notes' })
  @ApiNoContentResponse({ description: 'Deleted' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'id is not a UUID',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Note does not exist or belongs to another user',
  })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.notesService.remove(user.id, id);
  }
}
