import {
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { publicPassportSchema, recordViewSchema } from '@traceproduct/contracts';
import type { z } from 'zod';
import { Endpoint } from '../../../shared/http/endpoint.js';
import { idPipe, ZodPipe } from '../../../shared/http/zod-pipe.js';
import { downloadOf } from '../../documents/presentation/documents.controller.js';
import { imageQuerySchema } from '../../products/presentation/products.controller.js';
import { ReadPublicPassport } from '../application/read-public-passport.use-case.js';

@ApiTags('public')
@Controller('public/passports/:reference')
export class PublicPassportsController {
  constructor(@Inject(ReadPublicPassport) private readonly read: ReadPublicPassport) {}

  @Get()
  // Revalidated on each request: a new publication is visible at once.
  @Header('Cache-Control', 'public, no-cache')
  @Endpoint({
    summary: 'Consultar versión pública vigente.',
    access: 'public',
    response: publicPassportSchema,
    errors: [404],
  })
  find(@Param('reference') reference: string) {
    return this.read.execute(reference);
  }

  @Get('image')
  @Header('Cache-Control', 'public, max-age=86400')
  @Endpoint({
    summary: 'Obtener la imagen publicada.',
    access: 'public',
    query: imageQuerySchema,
    produces: ['image/webp'],
    errors: [404],
    extension: true,
  })
  async image(
    @Param('reference') reference: string,
    @Query(new ZodPipe(imageQuerySchema)) query: z.output<typeof imageQuerySchema>,
  ) {
    return new StreamableFile(await this.read.image(reference, query.w), { type: 'image/webp' });
  }

  @Get('documents/:id')
  @Endpoint({
    summary: 'Descargar un documento publicado.',
    access: 'public',
    produces: ['application/octet-stream'],
    errors: [400, 404],
    extension: true,
  })
  async document(@Param('reference') reference: string, @Param('id', idPipe) id: string) {
    const { content, contentType, fileName } = await this.read.document(reference, id);
    return downloadOf(content, contentType, fileName);
  }

  @Post('views')
  @Endpoint({
    summary: 'Contar una consulta, sin identificar a la persona.',
    access: 'public',
    status: 204,
    body: recordViewSchema,
    errors: [404],
    extension: true,
  })
  async recordView(
    @Param('reference') reference: string,
    @Body(new ZodPipe(recordViewSchema)) body: z.output<typeof recordViewSchema>,
  ) {
    await this.read.recordView(reference, body.source, body.locale);
  }
}
