import { WebsitePlatformType } from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CreateWebsiteConnectionDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name: string;

  @IsEnum(WebsitePlatformType)
  platformType: WebsitePlatformType;

  @IsUrl({ require_tld: false, require_protocol: true })
  @MaxLength(500)
  siteUrl: string;

  @IsOptional()
  @IsUrl({ require_tld: false, require_protocol: true })
  @MaxLength(500)
  apiBaseUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  blogBasePath?: string;

  @IsOptional()
  @IsBoolean()
  trailingSlash?: boolean;

  @IsOptional()
  @IsBoolean()
  isBenchmark?: boolean;

  @IsOptional()
  @IsIn(['BEARER_JWT', 'COOKIE_LOGIN', 'API_KEY', 'NONE'])
  authType?: 'BEARER_JWT' | 'COOKIE_LOGIN' | 'API_KEY' | 'NONE';

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(200)
  loginPath?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(80)
  authCookieName?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  credentialId?: string | null;
}

export class UpdateWebsiteConnectionDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @IsEnum(WebsitePlatformType)
  platformType?: WebsitePlatformType;

  @IsOptional()
  @IsUrl({ require_tld: false, require_protocol: true })
  @MaxLength(500)
  siteUrl?: string;

  @IsOptional()
  @IsUrl({ require_tld: false, require_protocol: true })
  @MaxLength(500)
  apiBaseUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  blogBasePath?: string;

  @IsOptional()
  @IsBoolean()
  trailingSlash?: boolean;

  @IsOptional()
  @IsBoolean()
  isBenchmark?: boolean;

  @IsOptional()
  @IsIn(['BEARER_JWT', 'COOKIE_LOGIN', 'API_KEY', 'NONE'])
  authType?: 'BEARER_JWT' | 'COOKIE_LOGIN' | 'API_KEY' | 'NONE';

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(200)
  loginPath?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(80)
  authCookieName?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  credentialId?: string | null;

  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;
}

export class VerifyLinksDto {
  @IsOptional()
  @IsBoolean()
  recordAuditFindings?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  maxPostsToCheck?: number;
}

export class PublishToWebsiteDto {
  @IsIn(['manual', 'platform_ai', 'avora_ai_then_push', 'nimeth_ai_then_push'])
  mode: 'manual' | 'platform_ai' | 'avora_ai_then_push' | 'nimeth_ai_then_push';

  // Manual or override fields
  @IsOptional() @IsString() @MaxLength(255) title?: string;
  @IsOptional() @IsString() @MaxLength(180) slug?: string;
  @IsOptional() @IsString() @MaxLength(2000) excerpt?: string;
  @IsOptional() @IsString() @MaxLength(100_000) content?: string;
  @IsOptional() @IsString() @MaxLength(80) category?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) tags?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) takeaways?: string[];
  @IsOptional() @IsString() @MaxLength(1000) coverImage?: string;
  @IsOptional() @IsString() @MaxLength(120) authorName?: string;
  @IsOptional() @IsBoolean() isPublished?: boolean;
  @IsOptional() @IsBoolean() isFeatured?: boolean;

  // Platform AI or Avora AI generation options
  @IsOptional() @IsString() @MaxLength(500) topic?: string;
  @IsOptional() @IsString() @MaxLength(4000) customPrompt?: string;
  @IsOptional() @IsString() providerId?: string;
  @IsOptional() @IsString() model?: string;
}

export class BookStudioActionDto {
  @IsIn(['outline', 'write-batch', 'generate-image', 'rewrite-section', 'publish'])
  action: 'outline' | 'write-batch' | 'generate-image' | 'rewrite-section' | 'publish';

  @IsOptional() @IsString() @MaxLength(4000) prompt?: string;
  @IsOptional() @IsString() @MaxLength(160) draftId?: string;
  @IsOptional() @IsString() @MaxLength(255) customTitle?: string;
  @IsOptional() @IsString() @MaxLength(80) genre?: string;
  @IsOptional() @IsIn(['novel', 'picture_book']) bookFormat?: 'novel' | 'picture_book';
  @IsOptional() @IsInt() @Min(4) @Max(120) targetPages?: number;
  @IsOptional() @IsString() @MaxLength(20) ageRating?: string;
  @IsOptional() @IsInt() @Min(1) @Max(120) startPage?: number;
  @IsOptional() @IsInt() @Min(1) @Max(8) batchSize?: number;
  @IsOptional() @IsInt() @Min(1) @Max(120) pageNumber?: number;
  @IsOptional() @IsString() @MaxLength(2000) instruction?: string;
}
