import { PartialType } from '@nestjs/swagger';
import { CreateNoteDto } from './create-note.dto';

// Same fields and rules as CreateNoteDto, but every field is optional,
// so PATCH can change just one field (e.g. only isPinned).
// PartialType from @nestjs/swagger keeps the validation rules and will also
// describe the DTO correctly in Swagger (Phase 6).
export class UpdateNoteDto extends PartialType(CreateNoteDto) {}
