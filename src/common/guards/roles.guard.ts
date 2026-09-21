import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from 'src/common/decorators/roles-auth-decorator';
import { IS_PUBLIC_KEY } from 'src/common/decorators/public.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';
import { hasRequiredRole } from 'src/common/utils/role.utils';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly jwtAuthGuard: JwtAuthGuard,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true; // token umuman tekshirilmaydi
    }

    const req = context.switchToHttp().getRequest();
    const user = this.jwtAuthGuard.extractAndVerifyUser(req);
    req.user = user;

    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const allowed = hasRequiredRole(user.role, requiredRoles);

    if (!allowed) {
      throw new ForbiddenException({ message: 'You are not allowed' });
    }

    return true;
  }
}
