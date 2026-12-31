import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import { legalNotice } from '@traceproduct/contracts';
import type { NextFunction, Request, Response } from 'express';
import { AppModule, type Dependencies } from './app.module.js';
import { RequestMetrics } from './shared/http/request-metrics.js';
import { SESSION_COOKIE } from './shared/http/session.guard.js';

export async function createApp(dependencies: Dependencies): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(dependencies), {
    logger: ['error', 'warn'],
    bodyParser: false,
    abortOnError: false,
  });
  app.disable('x-powered-by');
  app.use(app.get(RequestMetrics).middleware);
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    // Private answers must not stay in shared caches; public routes override this.
    response.setHeader('Cache-Control', 'private, no-cache');
    next();
  });
  app.useBodyParser('json', { limit: '256kb' });
  app.setGlobalPrefix('api/v1');
  return app;
}

export function createOpenApi(app: NestExpressApplication): OpenAPIObject {
  return SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('TraceProduct API')
      .setDescription(`Pasaportes digitales de productos textiles.\n\n${legalNotice}`)
      .setVersion('1.0.0')
      .addSecurity('session', { type: 'apiKey', in: 'cookie', name: SESSION_COOKIE })
      .build(),
    {
      operationIdFactory: (controller, method) =>
        `${controller.replace('Controller', '')}_${method}`,
    },
  );
}
