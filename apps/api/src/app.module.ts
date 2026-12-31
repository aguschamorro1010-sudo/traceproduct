import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import type { Configuration } from '@traceproduct/configuration';
import { Database } from '@traceproduct/database';
import type { ObjectStorage } from '@traceproduct/storage';
import { ACTIVITY_LOG } from './modules/activity/domain/activity-log.js';
import { PostgresActivityLog } from './modules/activity/infrastructure/postgres-activity-log.js';
import { ActivityController } from './modules/activity/presentation/activity.controller.js';
import { ANALYTICS_READER } from './modules/analytics/domain/analytics.reader.js';
import { PostgresAnalyticsReader } from './modules/analytics/infrastructure/postgres-analytics.reader.js';
import { AnalyticsController } from './modules/analytics/presentation/analytics.controller.js';
import { SUBSCRIPTION_REPOSITORY } from './modules/billing/domain/subscription.repository.js';
import { PostgresSubscriptionRepository } from './modules/billing/infrastructure/postgres-subscription.repository.js';
import { BillingController } from './modules/billing/presentation/billing.controller.js';
import { UploadDocument } from './modules/documents/application/upload-document.use-case.js';
import { DOCUMENT_REPOSITORY } from './modules/documents/domain/document.repository.js';
import { PostgresDocumentRepository } from './modules/documents/infrastructure/postgres-document.repository.js';
import { DocumentsController } from './modules/documents/presentation/documents.controller.js';
import { StartImport } from './modules/imports/application/start-import.use-case.js';
import { IMPORT_REPOSITORY } from './modules/imports/domain/import.repository.js';
import { PostgresImportRepository } from './modules/imports/infrastructure/postgres-import.repository.js';
import { ImportsController } from './modules/imports/presentation/imports.controller.js';
import { StartJob } from './modules/integrations/application/start-job.use-case.js';
import {
  CONNECTION_REPOSITORY,
  JOB_REPOSITORY,
} from './modules/integrations/domain/job.repository.js';
import { PostgresConnectionRepository } from './modules/integrations/infrastructure/postgres-connection.repository.js';
import { PostgresJobRepository } from './modules/integrations/infrastructure/postgres-job.repository.js';
import { IntegrationsController } from './modules/integrations/presentation/integrations.controller.js';
import { ManageMaterials } from './modules/materials/application/manage-materials.use-case.js';
import { MATERIAL_REPOSITORY } from './modules/materials/domain/material.repository.js';
import { PostgresMaterialRepository } from './modules/materials/infrastructure/postgres-material.repository.js';
import { MaterialsController } from './modules/materials/presentation/materials.controller.js';
import { OperationsController } from './modules/operations/presentation/operations.controller.js';
import { CreateDraft } from './modules/passports/application/create-draft.use-case.js';
import { GenerateQr } from './modules/passports/application/generate-qr.use-case.js';
import { PassportPresenter } from './modules/passports/application/passport-presenter.js';
import { PublishPassport } from './modules/passports/application/publish-passport.use-case.js';
import { ReviewPassport } from './modules/passports/application/review-passport.use-case.js';
import { SaveDraft } from './modules/passports/application/save-draft.use-case.js';
import { PASSPORT_REPOSITORY } from './modules/passports/domain/passport.repository.js';
import { PostgresPassportRepository } from './modules/passports/infrastructure/postgres-passport.repository.js';
import { QrCodeRenderer } from './modules/passports/infrastructure/qrcode-renderer.js';
import { PassportsController } from './modules/passports/presentation/passports.controller.js';
import { CreateProduct } from './modules/products/application/create-product.use-case.js';
import { ProductMedia } from './modules/products/application/product-media.use-case.js';
import { UpdateProduct } from './modules/products/application/update-product.use-case.js';
import { PRODUCT_REPOSITORY } from './modules/products/domain/product.repository.js';
import { PostgresProductRepository } from './modules/products/infrastructure/postgres-product.repository.js';
import { ProductsController } from './modules/products/presentation/products.controller.js';
import { ReadPublicPassport } from './modules/public-portal/application/read-public-passport.use-case.js';
import { PUBLIC_PASSPORT_REPOSITORY } from './modules/public-portal/domain/public-passport.repository.js';
import { PostgresPublicPassportRepository } from './modules/public-portal/infrastructure/postgres-public-passport.repository.js';
import { PublicPassportsController } from './modules/public-portal/presentation/public-passports.controller.js';
import { PostgresDemoSessionService } from './modules/session/infrastructure/postgres-demo-session.service.js';
import { SignedToken } from './modules/session/infrastructure/signed-token.js';
import { SessionController } from './modules/session/presentation/session.controller.js';
import { ErrorFilter } from './shared/http/error.filter.js';
import { RequestMetrics } from './shared/http/request-metrics.js';
import { SessionGuard } from './shared/http/session.guard.js';
import type { JobQueue } from './shared/jobs/job-queue.js';
import { provide } from './shared/provide.js';
import { CONFIGURATION, JOB_QUEUE, SESSION_SERVICE, STORAGE } from './shared/tokens.js';

export interface Dependencies {
  configuration: Configuration;
  database: Database;
  storage: ObjectStorage;
  queue: JobQueue;
}

const PASSPORTS = [PASSPORT_REPOSITORY, ACTIVITY_LOG, PassportPresenter, Database] as const;

/** The only place where ports meet their adapters. */
@Module({})
export class AppModule {
  static register({ configuration, database, storage, queue }: Dependencies): DynamicModule {
    const webUrl = configuration.publicWebUrl;
    const value = (token: symbol | typeof Database, useValue: unknown) => ({
      provide: token,
      useValue,
    });
    const providers: Provider[] = [
      value(CONFIGURATION, configuration),
      value(Database, database),
      value(STORAGE, storage),
      value(JOB_QUEUE, queue),

      value(ACTIVITY_LOG, new PostgresActivityLog(database)),
      value(ANALYTICS_READER, new PostgresAnalyticsReader(database)),
      value(CONNECTION_REPOSITORY, new PostgresConnectionRepository(database)),
      value(DOCUMENT_REPOSITORY, new PostgresDocumentRepository(database)),
      value(IMPORT_REPOSITORY, new PostgresImportRepository(database)),
      value(JOB_REPOSITORY, new PostgresJobRepository(database)),
      value(MATERIAL_REPOSITORY, new PostgresMaterialRepository(database)),
      value(PASSPORT_REPOSITORY, new PostgresPassportRepository(database)),
      value(PRODUCT_REPOSITORY, new PostgresProductRepository(database)),
      value(PUBLIC_PASSPORT_REPOSITORY, new PostgresPublicPassportRepository(database)),
      value(SUBSCRIPTION_REPOSITORY, new PostgresSubscriptionRepository(database)),
      value(
        SESSION_SERVICE,
        new PostgresDemoSessionService(database, new SignedToken(configuration.sessionSecret)),
      ),

      provide(CreateProduct, PRODUCT_REPOSITORY, ACTIVITY_LOG, Database),
      provide(UpdateProduct, PRODUCT_REPOSITORY, ACTIVITY_LOG, Database),
      provide(ProductMedia, PRODUCT_REPOSITORY, STORAGE, ACTIVITY_LOG),
      provide(ManageMaterials, MATERIAL_REPOSITORY, ACTIVITY_LOG, Database),
      provide(UploadDocument, DOCUMENT_REPOSITORY, STORAGE, ACTIVITY_LOG, Database),
      provide(SaveDraft, ...PASSPORTS),
      provide(ReviewPassport, ...PASSPORTS),
      provide(
        CreateDraft,
        PASSPORT_REPOSITORY,
        PRODUCT_REPOSITORY,
        ACTIVITY_LOG,
        PassportPresenter,
        Database,
      ),
      provide(
        PublishPassport,
        PASSPORT_REPOSITORY,
        PRODUCT_REPOSITORY,
        ACTIVITY_LOG,
        PassportPresenter,
        Database,
      ),
      {
        provide: PassportPresenter,
        useFactory: (passports: PostgresPassportRepository) =>
          new PassportPresenter(passports, webUrl),
        inject: [PASSPORT_REPOSITORY],
      },
      {
        provide: GenerateQr,
        useFactory: (passports: PostgresPassportRepository) =>
          new GenerateQr(passports, new QrCodeRenderer(), webUrl),
        inject: [PASSPORT_REPOSITORY],
      },
      provide(ReadPublicPassport, PUBLIC_PASSPORT_REPOSITORY, STORAGE),
      provide(StartImport, IMPORT_REPOSITORY, STORAGE, JOB_QUEUE, ACTIVITY_LOG, Database),
      provide(StartJob, JOB_REPOSITORY, JOB_QUEUE, ACTIVITY_LOG),

      { provide: RequestMetrics, useValue: new RequestMetrics() },
      { provide: APP_GUARD, useClass: SessionGuard },
      { provide: APP_FILTER, useClass: ErrorFilter },
    ];
    return {
      module: AppModule,
      controllers: [
        SessionController,
        ProductsController,
        MaterialsController,
        DocumentsController,
        PassportsController,
        PublicPassportsController,
        ImportsController,
        IntegrationsController,
        AnalyticsController,
        ActivityController,
        BillingController,
        OperationsController,
      ],
      providers,
    };
  }
}
