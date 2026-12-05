import {
  IsDateString,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateEventDto {
  @IsOptional() @IsString() @MinLength(3) @MaxLength(180) name?: string;
  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  description?: string;
  @IsOptional() @IsDateString() startsAt?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(180) venueName?: string;
  @IsOptional() @IsString() @MinLength(3) @MaxLength(255) venueAddress?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) city?: string;
  @IsOptional() @IsUrl({ require_tld: false }) coverImagePath?: string;
  @IsOptional() @IsUrl({ require_tld: false }) sectorMapPath?: string;
}
