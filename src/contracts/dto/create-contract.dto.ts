import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  IsDateString,
  IsNotEmpty,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CreateInstallmentDto } from './create-installment.dto';

export class CreateContractDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  client_id!: string;

  @ApiProperty({ example: 'Asesoría legal', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title!: string;

  @ApiPropertyOptional({ example: 'Descripción del servicio' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  description?: string;

  @ApiProperty({ example: '2026-11-27', format: 'date' })
  @IsDateString()
  signed_at!: string;

  @ApiProperty({ example: 1200000, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  total_amount!: number;

  @ApiPropertyOptional({ example: 'CLP', enum: ['CLP'], default: 'CLP' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['CLP'])
  currency?: 'CLP';

  @ApiProperty({ type: [CreateInstallmentDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => CreateInstallmentDto)
  installments!: CreateInstallmentDto[];
}
