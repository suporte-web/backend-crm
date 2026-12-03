import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { ClientsService } from './clients.service';
import { excluirCadastroComHistorico } from '../common/exclusao-cadastros';

jest.mock('../common/exclusao-cadastros', () => ({ excluirCadastroComHistorico: jest.fn() }));

describe('Permissões da decisão de exclusão do cadastro', () => {
  let prisma: any;
  let service: ClientsService;
  let solicitante: any;
  beforeEach(() => {
    jest.clearAllMocks();
    solicitante = { id: 'solicitante', role: UserRole.CONSULTORA, roles: [UserRole.CONSULTORA] };
    prisma = {
      clientDeletionRequest: {
        findUnique: jest.fn(async () => ({ id: 'pedido', status: 'PENDENTE', clientId: 'cadastro', requestedBy: solicitante, client: { id: 'cadastro', companyName: 'Empresa' } })),
        update: jest.fn(async ({ data }) => data),
      },
      timelineEvent: { create: jest.fn() },
      $transaction: jest.fn(async callback => callback(prisma)),
    };
    service = new ClientsService(prisma, { create: jest.fn() } as any, { notifyUsers: jest.fn() } as any, {} as any);
  });

  it.each(['APPROVE', 'REJECT'] as const)('Comercial pode decidir solicitação de Consultora: %s', async action => {
    await service.decideDeletionRequest({ sub: 'comercial', email: 'c@example.test', role: UserRole.COMERCIAL }, 'pedido', { action });
    expect(prisma.clientDeletionRequest.update).toHaveBeenCalled();
    if (action === 'APPROVE') expect(excluirCadastroComHistorico).toHaveBeenCalled();
    else expect(excluirCadastroComHistorico).not.toHaveBeenCalled();
  });

  it.each(['APPROVE', 'REJECT'] as const)('Comercial não decide pedido de usuário interno: %s', async action => {
    solicitante = { id: 'interno', role: UserRole.COMERCIAL, roles: [UserRole.COMERCIAL] };
    await expect(service.decideDeletionRequest({ sub: 'comercial', email: 'c@example.test', role: UserRole.COMERCIAL }, 'pedido', { action })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.clientDeletionRequest.update).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(excluirCadastroComHistorico).not.toHaveBeenCalled();
  });

  it.each([UserRole.ADMIN, UserRole.GESTAO])('%s pode aprovar solicitação interna', async role => {
    solicitante = { id: 'interno', role: UserRole.COMERCIAL };
    await service.decideDeletionRequest({ sub: 'gestor', email: 'g@example.test', role }, 'pedido', { action: 'APPROVE' });
    expect(excluirCadastroComHistorico).toHaveBeenCalled();
  });

  it.each([undefined, { role: UserRole.MARKETING }, { role: UserRole.CONSULTORA }])('outros perfis não podem decidir', async usuario => {
    await expect(service.decideDeletionRequest({ sub: 'usuario', email: 'u@example.test', ...usuario } as any, 'pedido', { action: 'APPROVE' })).rejects.toBeInstanceOf(ForbiddenException);
    expect(excluirCadastroComHistorico).not.toHaveBeenCalled();
  });
});
