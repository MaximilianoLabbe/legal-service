import { Controller, Post, Body, HttpCode, HttpStatus, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthService, ILoginResponse, IRefreshResponse } from './auth.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  /**
   * Login endpoint
   * POST /auth/login
   */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login de usuario', description: 'Autentica un usuario con email y contraseña' })
  @ApiBody({ type: LoginDto, description: 'Credenciales del usuario' })
  @ApiResponse({ status: 200, description: 'Login exitoso, retorna accessToken, refreshToken y datos del usuario', schema: { example: { accessToken: 'jwt-token', refreshToken: 'refresh-token', user: { id: 'uuid', email: 'user@example.com', role: 'admin' } } } })
  @ApiResponse({ status: 400, description: 'Credenciales inválidas' })
  async login(@Body() loginDto: LoginDto): Promise<ILoginResponse> {
    return this.authService.login(loginDto);
  }

  /**
   * Refresh Access Token endpoint
   * POST /auth/refresh
   * Renueva el accessToken usando el refreshToken
   */
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Renovar Access Token', description: 'Renueva el accessToken después de expirar (expira en 15 min). Envía el refreshToken en el body.' })
  @ApiBody({ schema: { type: 'object', properties: { refreshToken: { type: 'string', description: 'Refresh token obtenido en el login' } } } })
  @ApiResponse({ status: 200, description: 'Token renovado exitosamente', schema: { example: { accessToken: 'new-jwt-token' } } })
  @ApiResponse({ status: 401, description: 'Refresh token inválido o expirado' })
  async refresh(@Body('refreshToken') refreshToken: string): Promise<IRefreshResponse> {
    return this.authService.refresh(refreshToken);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Solicitar recuperación de contraseña' })
  @ApiBody({ type: ForgotPasswordDto })
  @ApiResponse({
    status: 200,
    description: 'Si el correo está registrado, se enviarán instrucciones de recuperación',
    schema: {
      example: {
        message: 'Si el correo está registrado, recibirás instrucciones para restablecer tu contraseña.',
      },
    },
  })
  @ApiResponse({ status: 429, description: 'Demasiadas solicitudes' })
  async forgotPassword(
    @Body() dto: ForgotPasswordDto,
    @Req() request: Request,
  ): Promise<{ message: string }> {
    const ipAddress = request.ip ?? request.socket.remoteAddress ?? 'unknown';
    return this.authService.forgotPassword(dto.email, ipAddress);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restablecer contraseña con un token de recuperación' })
  @ApiBody({ type: ResetPasswordDto })
  @ApiResponse({
    status: 200,
    description: 'Contraseña restablecida exitosamente',
    schema: { example: { message: 'Contraseña restablecida exitosamente.' } },
  })
  @ApiResponse({ status: 400, description: 'Token inválido o expirado' })
  @ApiResponse({ status: 429, description: 'Demasiados intentos' })
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Req() request: Request,
  ): Promise<{ message: string }> {
    const ipAddress = request.ip ?? request.socket.remoteAddress ?? 'unknown';
    return this.authService.resetPassword(dto.token, dto.password, ipAddress);
  }
}

