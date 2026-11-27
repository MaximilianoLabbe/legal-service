import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { PAYMENT_METHODS, PaymentMethod } from '../contracts.constants';

export class RegisterPaymentDto {
  @ApiProperty({ example: '2026-12-10', format: 'date' })
  @IsDateString()
  paid_at!: string;

  @ApiProperty({ enum: [...PAYMENT_METHODS], example: 'transfer' })
  @IsIn([...PAYMENT_METHODS])
  payment_method!: PaymentMethod;

  @ApiPropertyOptional({ example: 'OP-12345', maxLength: 255 })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(255)
  payment_reference?: string;
}
