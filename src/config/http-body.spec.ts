import { Body, Controller, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configurarCorpoHttp } from './http-body';

@Controller('body-limit-probe')
class BodyLimitProbeController {
  @Post()
  receber(@Body() body: Record<string, unknown>) {
    return { bytes: Buffer.byteLength(JSON.stringify(body)) };
  }
}

describe('Limite JSON do servidor HTTP', () => {
  let app: NestExpressApplication;
  beforeAll(async () => {
    const module = await Test.createTestingModule({ controllers: [BodyLimitProbeController] }).compile();
    app = module.createNestApplication<NestExpressApplication>({ logger: false });
    configurarCorpoHttp(app);
    await app.init();
  });
  afterAll(async () => { await app.close(); });

  it('aceita o tamanho de 311450 bytes que excedia o parser padrão', async () => {
    const envelope = { texto: '' };
    envelope.texto = 'a'.repeat(311450 - Buffer.byteLength(JSON.stringify(envelope)));
    await request(app.getHttpServer()).post('/body-limit-probe').send(envelope)
      .expect(201).expect({ bytes: 311450 });
  });

  it('comporta uma imagem de 1,5 MB em base64 e os demais campos JSON', async () => {
    const body = {
      fotoUrl: `data:image/png;base64,${Buffer.alloc(1.5 * 1024 * 1024).toString('base64')}`,
      observacoes: 'a'.repeat(311450),
    };
    await request(app.getHttpServer()).post('/body-limit-probe').send(body)
      .expect(201).expect({ bytes: Buffer.byteLength(JSON.stringify(body)) });
  });

  it('continua rejeitando JSON acima de 3 MB com status 413', async () => {
    await request(app.getHttpServer()).post('/body-limit-probe')
      .send({ texto: 'a'.repeat(3 * 1024 * 1024) }).expect(413);
  });

  it('continua rejeitando JSON malformado com status 400', async () => {
    await request(app.getHttpServer()).post('/body-limit-probe')
      .set('Content-Type', 'application/json').send('{"texto":').expect(400);
  });
});
