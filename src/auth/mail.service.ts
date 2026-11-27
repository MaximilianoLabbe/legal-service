import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly configService: ConfigService) {}

  async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    const host = this.configService.get<string>('MAIL_HOST');
    const port = Number(this.configService.get<string>('MAIL_PORT'));
    const user = this.configService.get<string>('MAIL_USER');
    const pass = this.configService.get<string>('MAIL_PASS');
    const from = this.configService.get<string>('MAIL_FROM');
    const frontendUrl = this.configService.get<string>('FRONTEND_URL');

    if (!host || !Number.isInteger(port) || !user || !pass || !from || !frontendUrl) {
      this.logger.error('Password reset email configuration is incomplete');
      throw new InternalServerErrorException('El servicio de correo no está configurado');
    }

    let resetUrl: URL;
    try {
      resetUrl = new URL('/reset-password', frontendUrl);
    } catch (error) {
      this.logger.error('FRONTEND_URL is invalid', error instanceof Error ? error.stack : undefined);
      throw new InternalServerErrorException('La URL del frontend no es válida');
    }
    resetUrl.searchParams.set('token', token);

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: this.configService.get<string>('MAIL_SECURE') === 'true' || port === 465,
      auth: { user, pass },
    });

    try {
      await transporter.sendMail({
        from,
        to: email,
        subject: 'Restablece tu contraseña',
        text: `Para restablecer tu contraseña, abre este enlace: ${resetUrl.toString()}\n\nEl enlace vence en 30 minutos y solo se puede usar una vez.`,
        html: `<p>Recibimos una solicitud para restablecer tu contraseña.</p><p><a href="${resetUrl.toString()}">Restablecer contraseña</a></p><p>El enlace vence en 30 minutos y solo se puede usar una vez.</p>`,
      });
    } catch (error) {
      this.logger.error(
        `Could not send password reset email: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new InternalServerErrorException('No se pudo enviar el correo de recuperación');
    }
  }
}
