import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsInt, Min, Max } from 'class-validator';

export class CreateInstallmentDto {
  @ApiProperty({ example: 1, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  number!: number;

  @ApiProperty({ example: 600000, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  amount!: number;

  @ApiProperty({ example: '2026-12-10', format: 'date' })
  @IsDateString()
  due_date!: string;
}
