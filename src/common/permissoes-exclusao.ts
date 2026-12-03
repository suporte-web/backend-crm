import { ForbiddenException } from '@nestjs/common';
import { hasAnyRole } from './user-roles';

type PerfisUsuario = { role?: string; roles?: string[] } | null | undefined;

export function validarDecisaoExclusao(usuario: PerfisUsuario, solicitante: PerfisUsuario) {
  if (hasAnyRole(usuario, ['ADMIN', 'GESTAO'])) return;
  if (hasAnyRole(usuario, ['COMERCIAL']) && hasAnyRole(solicitante, ['CONSULTORA'])) return;
  throw new ForbiddenException(
    'Comercial só pode analisar solicitações feitas por Consultora. Solicitações internas exigem Admin ou Gestão.',
  );
}
