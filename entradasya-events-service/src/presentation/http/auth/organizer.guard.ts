import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

import { AuthUser } from './auth-user';

@Injectable()
export class OrganizerGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const user = context.switchToHttp().getRequest<{ user: AuthUser }>().user;
    if (user?.role !== 'ORGANIZER')
      throw new ForbiddenException('Se requiere el rol organizador.');
    return true;
  }
}
