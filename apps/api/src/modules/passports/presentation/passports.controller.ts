import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  createPassportSchema,
  draftResultSchema,
  listOf,
  passportDetailSchema,
  passportPageSchema,
  passportQuerySchema,
  passportVersionSchema,
  requestChangesSchema,
  saveDraftSchema,
  versionSummarySchema,
  type SaveDraftInput,
} from '@traceproduct/contracts';
import { notFound } from '@traceproduct/domain';
import { z } from 'zod';
import type { SessionContext } from '../../../shared/actor.js';
import { Endpoint } from '../../../shared/http/endpoint.js';
import { CurrentSession } from '../../../shared/http/session.guard.js';
import { idPipe, ZodPipe } from '../../../shared/http/zod-pipe.js';
import { CreateDraft } from '../application/create-draft.use-case.js';
import { GenerateQr } from '../application/generate-qr.use-case.js';
import { PassportPresenter, presentVersion } from '../application/passport-presenter.js';
import { PublishPassport } from '../application/publish-passport.use-case.js';
import { ReviewPassport } from '../application/review-passport.use-case.js';
import { SaveDraft } from '../application/save-draft.use-case.js';
import { PASSPORT_REPOSITORY, type PassportRepository } from '../domain/passport.repository.js';

const qrQuerySchema = z.object({ format: z.enum(['svg', 'png']).default('svg') });
const versionPipe = new ZodPipe(z.coerce.number().int().min(1).max(1_000_000));

@ApiTags('passports')
@Controller('passports')
export class PassportsController {
  constructor(
    @Inject(PASSPORT_REPOSITORY) private readonly passports: PassportRepository,
    @Inject(PassportPresenter) private readonly presenter: PassportPresenter,
    @Inject(CreateDraft) private readonly createDraft: CreateDraft,
    @Inject(SaveDraft) private readonly saveDraft: SaveDraft,
    @Inject(ReviewPassport) private readonly reviewPassport: ReviewPassport,
    @Inject(PublishPassport) private readonly publishPassport: PublishPassport,
    @Inject(GenerateQr) private readonly generateQr: GenerateQr,
  ) {}

  @Get()
  @Endpoint({
    summary: 'Listar pasaportes.',
    access: 'workspace:read',
    query: passportQuerySchema,
    response: passportPageSchema,
    extension: true,
  })
  list(
    @CurrentSession() session: SessionContext,
    @Query(new ZodPipe(passportQuerySchema)) query: z.output<typeof passportQuerySchema>,
  ) {
    return this.passports.list(session.workspaceId, query);
  }

  @Post()
  @Endpoint({
    summary: 'Crear borrador: el primero, o la siguiente versión de un pasaporte publicado.',
    access: 'passport:edit',
    status: 201,
    body: createPassportSchema,
    response: passportDetailSchema,
    errors: [404, 409],
  })
  create(
    @CurrentSession() session: SessionContext,
    @Body(new ZodPipe(createPassportSchema)) body: z.output<typeof createPassportSchema>,
  ) {
    return this.createDraft.execute(session, body);
  }

  @Get(':id')
  @Endpoint({
    summary: 'Consultar pasaporte.',
    access: 'workspace:read',
    response: passportDetailSchema,
    errors: [400, 404],
  })
  async find(@CurrentSession() session: SessionContext, @Param('id', idPipe) id: string) {
    return this.presenter.detail(session.workspaceId, await this.require(session, id));
  }

  @Patch(':id/draft')
  @Endpoint({
    summary: 'Guardar borrador y versión esperada.',
    access: 'passport:edit',
    body: saveDraftSchema,
    response: draftResultSchema,
    errors: [404, 409, 422],
  })
  save(
    @CurrentSession() session: SessionContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(saveDraftSchema)) body: SaveDraftInput,
  ) {
    return this.saveDraft.execute(session, id, body);
  }

  @Post(':id/review')
  @Endpoint({
    summary: 'Solicitar revisión.',
    access: 'passport:edit',
    response: passportDetailSchema,
    errors: [400, 404, 422],
  })
  review(@CurrentSession() session: SessionContext, @Param('id', idPipe) id: string) {
    return this.reviewPassport.execute(session, id, 'submit_review');
  }

  @Post(':id/approve')
  @Endpoint({
    summary: 'Aprobar la versión en revisión.',
    access: 'passport:review',
    response: passportDetailSchema,
    errors: [400, 404, 422],
    extension: true,
  })
  approve(@CurrentSession() session: SessionContext, @Param('id', idPipe) id: string) {
    return this.reviewPassport.execute(session, id, 'approve');
  }

  @Post(':id/request-changes')
  @Endpoint({
    summary: 'Devolver la versión a borrador con una nota.',
    access: 'passport:review',
    body: requestChangesSchema,
    response: passportDetailSchema,
    errors: [404, 422],
    extension: true,
  })
  requestChanges(
    @CurrentSession() session: SessionContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(requestChangesSchema)) body: z.output<typeof requestChangesSchema>,
  ) {
    return this.reviewPassport.execute(session, id, 'request_changes', body.note);
  }

  @Post(':id/publish')
  @Endpoint({
    summary: 'Publicar versión aprobada.',
    access: 'passport:publish',
    response: passportDetailSchema,
    errors: [400, 404, 422],
  })
  publish(@CurrentSession() session: SessionContext, @Param('id', idPipe) id: string) {
    return this.publishPassport.publish(session, id);
  }

  @Post(':id/archive')
  @Endpoint({
    summary: 'Archivar la publicación vigente y retirarla del portal.',
    access: 'passport:publish',
    response: passportDetailSchema,
    errors: [400, 404, 422],
    extension: true,
  })
  archive(@CurrentSession() session: SessionContext, @Param('id', idPipe) id: string) {
    return this.publishPassport.archive(session, id);
  }

  @Get(':id/versions')
  @Endpoint({
    summary: 'Consultar historial.',
    access: 'workspace:read',
    response: listOf(versionSummarySchema),
    errors: [400, 404],
  })
  async versions(@CurrentSession() session: SessionContext, @Param('id', idPipe) id: string) {
    await this.require(session, id);
    return { items: await this.passports.versions(id) };
  }

  @Get(':id/versions/:versionNumber')
  @Endpoint({
    summary: 'Consultar el contenido de una versión histórica.',
    access: 'workspace:read',
    response: passportVersionSchema,
    errors: [400, 404],
    extension: true,
  })
  async version(
    @CurrentSession() session: SessionContext,
    @Param('id', idPipe) id: string,
    @Param('versionNumber', versionPipe) versionNumber: number,
  ) {
    await this.require(session, id);
    const version = await this.passports.version(id, versionNumber);
    if (!version) throw notFound('version');
    return presentVersion(version);
  }

  @Get(':id/qr')
  @Endpoint({
    summary: 'Obtener QR.',
    access: 'workspace:read',
    query: qrQuerySchema,
    produces: ['image/svg+xml', 'image/png'],
    errors: [404, 422],
  })
  async qr(
    @CurrentSession() session: SessionContext,
    @Param('id', idPipe) id: string,
    @Query(new ZodPipe(qrQuerySchema)) query: z.output<typeof qrQuerySchema>,
  ) {
    const qr = await this.generateQr.execute(session.workspaceId, id, query.format);
    return new StreamableFile(qr.content, {
      type: qr.type,
      disposition: `inline; filename="${qr.fileName}"`,
    });
  }

  private async require(session: SessionContext, id: string) {
    const passport = await this.passports.find(session.workspaceId, id);
    if (!passport) throw notFound('passport');
    return passport;
  }
}
