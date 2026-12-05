import {
  IsInt,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateSectorDto {
  @IsString() @MinLength(1) @MaxLength(120) name!: string;
  @IsString() @MinLength(3) @MaxLength(1000) description!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9999999999) price!: number;
  @IsInt() @Min(1) @Max(1000000) capacity!: number;
}
