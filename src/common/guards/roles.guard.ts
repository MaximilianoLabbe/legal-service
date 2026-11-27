import { Injectable, CanActivate, ExecutionContext, ForbiddenException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export function normalizeRole(role: unknown): string | undefined {
  if (typeof role !== 'string') {
    return undefined;
  }

  const normalizedRole = role.trim().toLowerCase();
  if (['admin', 'administrator', 'administrador'].includes(normalizedRole)) {
    return 'admin';
  }

  return normalizedRole || undefined;
}

/**
 * Guard para verificar roles de usuario
 */
@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger(RolesGuard.name);

  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>('roles', [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      this.logger.warn('User not found in request');
      throw new ForbiddenException('Usuario no autenticado');
    }

    const userRole = normalizeRole(user.role);
    const normalizedRequiredRoles = requiredRoles.map(normalizeRole);
    if (!userRole || !normalizedRequiredRoles.includes(userRole)) {
      this.logger.warn(`User ${user.email} tried to access forbidden resource`);
      throw new ForbiddenException('No tienes permisos para gestionar contratos y pagos.');
    }

    return true;
  }
}
