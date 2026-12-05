import {
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

export class AiChatDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1_000)
  @Matches(/^[\p{L}\p{M}\p{N}\p{P}\p{Z}\p{S}]+$/u)
  message!: string;

  @IsOptional() @IsUUID("4") conversationId?: string | null;

  /** Slug of the product page the shopper is viewing, used as "this item". */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  productSlug?: string;
}
