import type { NestExpressApplication } from '@nestjs/platform-express';

// Fotos de cadastro aceitam 1,5 MB; base64 ocupa aproximadamente 2 MB,
// além dos demais campos JSON. Multipart mantém os limites dos interceptors.
export const JSON_BODY_LIMIT = '3mb';

export function configurarCorpoHttp(app: NestExpressApplication) {
  app.useBodyParser('json', { limit: JSON_BODY_LIMIT });
}
