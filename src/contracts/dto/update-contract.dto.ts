import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';
import { CONTRACT_STATUSES, ContractStatus } from '../contracts.constants';

export class UpdateContractDto {
  @ApiPropertyOptional({ example: 'Asesoría legal anual', maxLength: 255 })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional({ example: 'Descripción actualizada' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  description?: string;

  @ApiPropertyOptional({ enum: [...CONTRACT_STATUSES] })
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn([...CONTRACT_STATUSES])
  status?: ContractStatus;
}
