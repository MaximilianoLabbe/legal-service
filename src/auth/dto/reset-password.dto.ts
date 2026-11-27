import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length, MinLength } from 'class-validator';

export class ResetPasswordDto {
  @ApiProperty({ description: 'Token de recuperación recibido por email' })
  @IsString({ message: 'Token debe ser string' })
  @IsNotEmpty({ message: 'Token es requerido' })
  @Length(64, 64, { message: 'Token inválido' })
  token!: string;

  @ApiProperty({ example: 'NuevaContrasena123', minLength: 6 })
  @IsString({ message: 'Password debe ser string' })
  @MinLength(6, { message: 'Password debe tener al menos 6 caracteres' })
  password!: string;
}
