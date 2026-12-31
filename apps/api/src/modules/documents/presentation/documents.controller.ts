import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  StreamableFile,
  UploadedFile,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { documentInputSchema, documentSchema, listOf } from '@traceproduct/contracts';
import { notFound } from '@traceproduct/domain';
import type { ObjectStorage } from '@traceproduct/storage';
import type { z } from 'zod';
import type { SessionContext } from '../../../shared/actor.js';
import { Endpoint } from '../../../shared/http/endpoint.js';
import { CurrentSession } from '../../../shared/http/session.guard.js';
import { AcceptFile, requireFile, type UploadedFileData } from '../../../shared/http/upload.js';
import { idPipe, ZodPipe } from '../../../shared/http/zod-pipe.js';
import { STORAGE } from '../../../shared/tokens.js';
import { UploadDocument } from '../application/upload-document.use-case.js';
import { DOCUMENT_REPOSITORY, type DocumentRepository } from '../domain/document.repository.js';

@ApiTags('documents')
@Controller('documents')
export class DocumentsController {
  constructor(
    @Inject(DOCUMENT_REPOSITORY) private readonly documents: DocumentRepository,
    @Inject(UploadDocument) private readonly upload: UploadDocument,
    @Inject(STORAGE) private readonly storage: ObjectStorage,
  ) {}

  @Get()
  @Endpoint({
    summary: 'Listar documentos.',
    access: 'workspace:read',
    response: listOf(documentSchema),
    extension: true,
  })
  async list(@CurrentSession() session: SessionContext) {
    return { items: await this.documents.list(session.workspaceId) };
  }

  @Post()
  @AcceptFile(10 * 1024 * 1024)
  @Endpoint({
    summary: 'Subir un documento (PDF, PNG, JPG o texto, hasta 10 MB).',
    access: 'document:write',
    status: 201,
    multipart: documentInputSchema,
    response: documentSchema,
    errors: [400, 413, 422],
    extension: true,
  })
  create(
    @CurrentSession() session: SessionContext,
    @UploadedFile() file: UploadedFileData | undefined,
    @Body(new ZodPipe(documentInputSchema)) body: z.output<typeof documentInputSchema>,
  ) {
    const { buffer, originalname } = requireFile(file);
    return this.upload.execute(session, { ...body, fileName: originalname, content: buffer });
  }

  @Get(':id/content')
  @Endpoint({
    summary: 'Descargar un documento.',
    access: 'workspace:read',
    produces: ['application/octet-stream'],
    errors: [400, 404],
    extension: true,
  })
  async content(@CurrentSession() session: SessionContext, @Param('id', idPipe) id: string) {
    const document = await this.documents.find(session.workspaceId, id);
    const content = document && (await this.storage.get(document.objectKey));
    if (!content) throw notFound('document');
    return downloadOf(content, document.contentType, document.fileName);
  }
}

/** Always an attachment: an uploaded file never renders inside the application's origin. */
export const downloadOf = (content: Buffer, type: string, fileName: string): StreamableFile =>
  new StreamableFile(content, {
    type,
    disposition: `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
  });
