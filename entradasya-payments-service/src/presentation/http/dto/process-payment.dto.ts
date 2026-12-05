import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class CardPaymentDto {
  @Matches(/^\d{16}$/, {
    message: 'El número de tarjeta debe tener exactamente 16 dígitos.',
  })
  cardNumber!: string;

  @IsString()
  @Length(2, 120)
  cardHolder!: string;

  @IsInt()
  @Min(1)
  @Max(12)
  expiryMonth!: number;

  @IsInt()
  @Min(2026)
  @Max(2100)
  expiryYear!: number;

  @Matches(/^\d{3}$/, {
    message: 'El código de seguridad debe tener exactamente 3 dígitos.',
  })
  cvv!: string;
}

export class ProcessPaymentDto {
  @IsUUID()
  orderId!: string;

  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @Min(0.01)
  amount!: number;

  @IsIn(['BOB'])
  currency!: string;

  @ValidateNested()
  @Type(() => CardPaymentDto)
  payment!: CardPaymentDto;
}
