import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { normalizeRole, RolesGuard } from './roles.guard';

describe('normalizeRole', () => {
  it.each(['admin', 'ADMIN', 'administrator', 'Administrator', 'administrador'])(
    'normalizes %s to admin',
    (role) => {
      expect(normalizeRole(role)).toBe('admin');
    },
  );

  it('does not convert other roles to admin', () => {
    expect(normalizeRole('lawyer')).toBe('lawyer');
    expect(normalizeRole('')).toBeUndefined();
    expect(normalizeRole(undefined)).toBeUndefined();
  });

  it.each(['admin', 'ADMIN', 'administrator', 'administrador'])(
    'authorizes administrative role alias %s',
    (role) => {
      const reflector = {
        getAllAndOverride: jest.fn().mockReturnValue(['admin']),
      } as unknown as Reflector;
      const guard = new RolesGuard(reflector);
      const handler = () => undefined;
      const controllerClass = class AdminContractsController {};
      const context = {
        getHandler: () => handler,
        getClass: () => controllerClass,
        switchToHttp: () => ({
          getRequest: () => ({ user: { role, email: 'admin@example.com' } }),
        }),
      } as unknown as ExecutionContext;

      expect(guard.canActivate(context)).toBe(true);
      expect(reflector.getAllAndOverride).toHaveBeenCalledWith('roles', [
        handler,
        controllerClass,
      ]);
    },
  );

  it('rejects a non-administrative role', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['admin']),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    const controllerClass = class AdminContractsController {};
    const context = {
      getHandler: () => () => undefined,
      getClass: () => controllerClass,
      switchToHttp: () => ({
        getRequest: () => ({ user: { role: 'lawyer', email: 'lawyer@example.com' } }),
      }),
    } as unknown as ExecutionContext;

    expect(() => guard.canActivate(context)).toThrow(
      new ForbiddenException('No tienes permisos para gestionar contratos y pagos.'),
    );
  });
});
