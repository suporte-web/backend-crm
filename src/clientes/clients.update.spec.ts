import { ConflictException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { ClientsService } from './clients.service';

describe('Edição de documento do cadastro', () => {
  let service: ClientsService;
  let client: Record<string, any>;
  let prisma: any;
  let tx: any;
  const admin = { sub: 'admin', role: UserRole.ADMIN };

  beforeEach(() => {
    client = {
      id: 'cadastro', document: null, user: null, userId: null,
      companyName: 'Empresa', contacts: [], segmentoOrigem: 'MANUAL',
    };
    tx = {
      client: { update: jest.fn(async ({ data }) => ({ ...client, ...data, contacts: [] })) },
      lead: { findUnique: jest.fn().mockResolvedValue(null) },
      timelineEvent: { create: jest.fn().mockResolvedValue({}) },
    };
    prisma = {
      client: {
        findUnique: jest.fn(async () => client),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn(async (callback) => callback(tx)),
    };
    service = new ClientsService(
      prisma,
      { create: jest.fn().mockResolvedValue({}) } as any,
      { notifyUsers: jest.fn().mockResolvedValue(undefined) } as any,
      {} as any,
    );
  });

  it.each(['', '   ', './-'])('grava documento vazio como null (%p)', async (document) => {
    await service.update(admin, client.id, { document });
    expect(tx.client.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ document: null }),
    }));
    expect(prisma.client.findFirst).not.toHaveBeenCalled();
  });

  it('mantém o documento quando não foi enviado na edição', async () => {
    client.document = '12345678000190';
    await service.update(admin, client.id, { phone: '41999999999' });
    expect(tx.client.update.mock.calls[0][0].data.document).toBeUndefined();
    expect(prisma.client.findFirst).not.toHaveBeenCalled();
  });

  it('normaliza o documento e exclui o próprio cadastro da consulta', async () => {
    client.document = '12345678000190';
    await service.update(admin, client.id, { document: '12.345.678/0001-90' });
    expect(prisma.client.findFirst).toHaveBeenCalledWith({
      where: { document: '12345678000190', id: { not: client.id } },
      select: { id: true },
    });
    expect(tx.client.update.mock.calls[0][0].data.document).toBe('12345678000190');
  });

  it.each([UserRole.ADMIN, UserRole.CONSULTORA])('rejeita duplicidade antes de gravar (%s)', async (role) => {
    prisma.client.findFirst.mockResolvedValue({ id: 'outro-cadastro' });
    await expect(service.update({ ...admin, role }, client.id, { document: '12.345.678/0001-90' }))
      .rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    { target: ['document'] },
    { target: 'Client_document_key' },
    { driverAdapterError: { cause: { constraint: { fields: ['document'] } } } },
  ])('retorna 409 se outra requisição gravar o documento simultaneamente (%j)', async (meta) => {
    tx.client.update.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('Duplicado', {
      code: 'P2002', clientVersion: '7.8.0', meta,
    }));
    await expect(service.update(admin, client.id, { document: '12345678000190' }))
      .rejects.toMatchObject({ status: 409 });
  });

  it('preserva erros de outras restrições para não informar documento duplicado indevidamente', async () => {
    const error = new Prisma.PrismaClientKnownRequestError('Outra restrição', {
      code: 'P2002', clientVersion: '7.8.0', meta: { target: ['email'] },
    });
    tx.client.update.mockRejectedValue(error);
    await expect(service.update(admin, client.id, { document: '12345678000190' })).rejects.toBe(error);
  });
});
