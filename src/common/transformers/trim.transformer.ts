/**
 * For use with class-transformer's @Transform: removes spaces around strings,
 * so "   " becomes "" and fails @IsNotEmpty(). Other values pass through.
 */
export const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;
