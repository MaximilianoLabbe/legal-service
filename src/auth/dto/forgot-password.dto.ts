import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class ForgotPasswordDto {
  @ApiProperty({ example: 'usuario@correo.com', description: 'Email asociado a la cuenta' })
  @IsEmail({}, { message: 'Email debe ser válido' })
  email!: string;
}
