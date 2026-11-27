import {
  Injectable,
  BadRequestException,
  HttpException,
  HttpStatus,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import { AuthRateLimit } from './entities/auth-rate-limit.entity';
import { User } from '../users/entities/user.entity';
import { MailService } from './mail.service';

export interface ITokenPayload {
  sub: string;
  email: string;
  role: string;
}

export interface ILoginResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    role: string;
  };
}

export interface IRefreshResponse {
  accessToken: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly forgotPasswordMessage =
    'Si el correo está registrado, recibirás instrucciones para restablecer tu contraseña.';

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private readonly dataSource: DataSource,
    @InjectRepository(PasswordResetToken)
    private readonly resetTokenRepository: Repository<PasswordResetToken>,
    @InjectRepository(AuthRateLimit)
    private readonly rateLimitRepository: Repository<AuthRateLimit>,
    private readonly mailService: MailService,
  ) {}

  /**
   * Validar credenciales del usuario
   * @param email - Email del usuario
   * @param password - Contraseña en texto plano
   */
  async validateUser(email: string, password: string) {
    email = email.trim().toLowerCase();
    this.logger.debug(`Validating user: ${email}`);
    const user = await this.usersService.findByEmail(email);

    if (!user) {
      this.logger.warn(`User not found: ${email}`);
      throw new BadRequestException('Credenciales inválidas');
    }

    if (!user.password) {
      this.logger.error(`User password not set: ${email}`);
      throw new BadRequestException('Credenciales inválidas');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      this.logger.warn(`Invalid password for user: ${email}`);
      throw new BadRequestException('Credenciales inválidas');
    }

    this.logger.log(`User validated successfully: ${email}`);
    return user;
  }

  /**
   * Login del usuario y generación de JWT y Refresh Token
   * @param loginDto - Datos de login (email y password)
   */
  async login(loginDto: LoginDto): Promise<ILoginResponse> {
    const { email, password } = loginDto;

    const user = await this.validateUser(email, password);

    const payload: ITokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(payload, {
      expiresIn: this.configService.get<string>('jwt.refreshExpiresIn') || '7d',
    } as any);

    this.logger.log(`User logged in: ${email}`);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
    };
  }

  /**
   * Renovar Access Token usando Refresh Token
   * @param refreshToken - Refresh token válido
   */
  async refresh(refreshToken: string): Promise<IRefreshResponse> {
    try {
      const payload = this.jwtService.verify(refreshToken);
      
      const newPayload: ITokenPayload = {
        sub: payload.sub,
        email: payload.email,
        role: payload.role,
      };

      const newAccessToken = this.jwtService.sign(newPayload);

      this.logger.log(`Token refreshed for user: ${payload.email}`);

      return {
        accessToken: newAccessToken,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Invalid refresh token: ${message}`);
      throw new UnauthorizedException('Refresh token inválido o expirado');
    }
  }

  /**
   * Validar JWT token
   * @param token - JWT token
   */
  async validateToken(token: string) {
    try {
      return this.jwtService.verify(token);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Invalid token: ${message}`);
      throw new BadRequestException('Token inválido');
    }
  }

  /**
   * Hashear contraseña
   * @param password - Contraseña en texto plano
   */
  async hashPassword(password: string): Promise<string> {
    const saltRounds = 10;
    return bcrypt.hash(password, saltRounds);
  }

  async forgotPassword(email: string, ipAddress: string): Promise<{ message: string }> {
    const normalizedEmail = email.trim().toLowerCase();
    await this.consumeRateLimit(`forgot:ip:${ipAddress}`, 10, 3600);
    await this.consumeRateLimit(`forgot:email:${normalizedEmail}`, 3, 3600);

    const user = await this.usersService.findByEmail(normalizedEmail);
    if (!user) {
      return { message: this.forgotPasswordMessage };
    }

    const token = randomBytes(32).toString('hex');
    const tokenHash = this.hashValue(token);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await this.resetTokenRepository.upsert(
      { userId: user.id, tokenHash, expiresAt },
      ['userId'],
    );

    try {
      await this.mailService.sendPasswordResetEmail(normalizedEmail, token);
    } catch (error) {
      await this.resetTokenRepository.delete({ userId: user.id, tokenHash });
      this.logger.error(
        `Password reset email delivery failed for user ${user.id}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    return { message: this.forgotPasswordMessage };
  }

  async resetPassword(
    token: string,
    password: string,
    ipAddress: string,
  ): Promise<{ message: string }> {
    const tokenHash = this.hashValue(token);
    await this.consumeRateLimit(`reset:ip:${ipAddress}`, 10, 3600);
    await this.consumeRateLimit(`reset:token:${tokenHash}`, 5, 3600);

    const valid = await this.dataSource.transaction(async (manager) => {
      const resetTokens = manager.getRepository(PasswordResetToken);
      const resetToken = await resetTokens.findOne({
        where: { tokenHash },
        lock: { mode: 'pessimistic_write' },
      });

      if (!resetToken || resetToken.expiresAt.getTime() <= Date.now()) {
        return false;
      }

      const hashedPassword = await this.hashPassword(password);
      await manager.getRepository(User).update(
        { id: resetToken.userId },
        { password: hashedPassword },
      );
      await resetTokens.delete({ id: resetToken.id });
      return true;
    });

    if (!valid) {
      throw new BadRequestException('El enlace de recuperación no es válido o expiró.');
    }

    return { message: 'Contraseña restablecida exitosamente.' };
  }

  private async consumeRateLimit(key: string, limit: number, windowSeconds: number): Promise<void> {
    const keyHash = this.hashValue(key);
    const rows: Array<{ request_count: number | string }> = await this.dataSource.query(
      `INSERT INTO auth_rate_limits (key_hash, window_started_at, request_count)
       VALUES ($1, NOW(), 1)
       ON CONFLICT (key_hash) DO UPDATE SET
         request_count = CASE
           WHEN auth_rate_limits.window_started_at <= NOW() - ($2::int * INTERVAL '1 second') THEN 1
           ELSE auth_rate_limits.request_count + 1
         END,
         window_started_at = CASE
           WHEN auth_rate_limits.window_started_at <= NOW() - ($2::int * INTERVAL '1 second') THEN NOW()
           ELSE auth_rate_limits.window_started_at
         END
       RETURNING request_count`,
      [keyHash, windowSeconds],
    );

    if (Number(rows[0].request_count) > limit) {
      throw new HttpException(
        'Demasiadas solicitudes. Inténtalo más tarde.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    await this.rateLimitRepository
      .createQueryBuilder()
      .delete()
      .where('window_started_at < NOW() - INTERVAL \'1 day\'')
      .execute();
  }

  private hashValue(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }
}
