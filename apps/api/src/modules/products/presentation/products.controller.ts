import {
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  categorySchema,
  compositionItemSchema,
  listOf,
  productDetailSchema,
  productInputSchema,
  productPageSchema,
  productPatchSchema,
  productQuerySchema,
  variantInputSchema,
} from '@traceproduct/contracts';
import { notFound } from '@traceproduct/domain';
import { z } from 'zod';
import type { SessionContext } from '../../../shared/actor.js';
import { Endpoint } from '../../../shared/http/endpoint.js';
import { CurrentSession } from '../../../shared/http/session.guard.js';
import { AcceptFile, requireFile, type UploadedFileData } from '../../../shared/http/upload.js';
import { idPipe, ZodPipe } from '../../../shared/http/zod-pipe.js';
import { CreateProduct } from '../application/create-product.use-case.js';
import { ProductMedia } from '../application/product-media.use-case.js';
import { UpdateProduct } from '../application/update-product.use-case.js';
import { PRODUCT_REPOSITORY, type ProductRepository } from '../domain/product.repository.js';

export const imageQuerySchema = z.object({
  w: z.coerce.number().int().min(1).max(4000).default(640),
  v: z.string().max(40).optional(),
});

@ApiTags('products')
@Controller()
export class ProductsController {
  constructor(
    @Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository,
    @Inject(CreateProduct) private readonly createProduct: CreateProduct,
    @Inject(UpdateProduct) private readonly updateProduct: UpdateProduct,
    @Inject(ProductMedia) private readonly media: ProductMedia,
  ) {}

  @Get('categories')
  @Endpoint({
    summary: 'Listar categorías.',
    access: 'workspace:read',
    response: listOf(categorySchema),
    extension: true,
  })
  async categories() {
    return { items: await this.products.categories() };
  }

  @Get('products')
  @Endpoint({
    summary: 'Listar productos con filtros y paginación.',
    access: 'workspace:read',
    query: productQuerySchema,
    response: productPageSchema,
  })
  list(
    @CurrentSession() session: SessionContext,
    @Query(new ZodPipe(productQuerySchema)) query: z.output<typeof productQuerySchema>,
  ) {
    return this.products.list(session.workspaceId, query);
  }

  @Post('products')
  @Endpoint({
    summary: 'Crear producto.',
    access: 'product:write',
    status: 201,
    body: productInputSchema,
    response: productDetailSchema,
    errors: [409, 422],
  })
  create(
    @CurrentSession() session: SessionContext,
    @Body(new ZodPipe(productInputSchema)) body: z.output<typeof productInputSchema>,
  ) {
    return this.createProduct.execute(session, body);
  }

  @Get('products/:id')
  @Endpoint({
    summary: 'Consultar producto.',
    access: 'workspace:read',
    response: productDetailSchema,
    errors: [400, 404],
  })
  find(@CurrentSession() session: SessionContext, @Param('id', idPipe) id: string) {
    return this.require(session.workspaceId, id);
  }

  @Patch('products/:id')
  @Endpoint({
    summary: 'Modificar datos del producto.',
    access: 'product:write',
    body: productPatchSchema,
    response: productDetailSchema,
    errors: [404, 409, 422],
  })
  update(
    @CurrentSession() session: SessionContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(productPatchSchema)) body: z.output<typeof productPatchSchema>,
  ) {
    return this.updateProduct.execute(session, id, body);
  }

  @Get('products/:id/materials')
  @Endpoint({
    summary: 'Consultar composición.',
    access: 'workspace:read',
    response: listOf(compositionItemSchema),
    errors: [400, 404],
  })
  async materials(@CurrentSession() session: SessionContext, @Param('id', idPipe) id: string) {
    return { items: (await this.require(session.workspaceId, id)).materials };
  }

  @Post('products/:id/variants')
  @Endpoint({
    summary: 'Agregar una variante.',
    access: 'product:write',
    status: 201,
    body: variantInputSchema,
    response: productDetailSchema,
    errors: [404, 409],
    extension: true,
  })
  async addVariant(
    @CurrentSession() session: SessionContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(variantInputSchema)) body: z.output<typeof variantInputSchema>,
  ) {
    await this.require(session.workspaceId, id);
    await this.products.addVariant(id, body);
    return this.require(session.workspaceId, id);
  }

  @Post('products/:id/image')
  @AcceptFile(8 * 1024 * 1024)
  @Endpoint({
    summary: 'Sustituir la imagen (JPG, PNG o WebP, hasta 8 MB).',
    access: 'product:write',
    multipart: z.object({}),
    response: productDetailSchema,
    errors: [400, 404, 413, 422],
    extension: true,
  })
  replaceImage(
    @CurrentSession() session: SessionContext,
    @Param('id', idPipe) id: string,
    @UploadedFile() file: UploadedFileData | undefined,
  ) {
    return this.media.replace(session, id, requireFile(file).buffer);
  }

  @Get('products/:id/image')
  @Header('Cache-Control', 'private, max-age=86400')
  @Endpoint({
    summary: 'Obtener la imagen en el ancho disponible más próximo.',
    access: 'workspace:read',
    query: imageQuerySchema,
    produces: ['image/webp'],
    errors: [404],
    extension: true,
  })
  async image(
    @CurrentSession() session: SessionContext,
    @Param('id', idPipe) id: string,
    @Query(new ZodPipe(imageQuerySchema)) query: z.output<typeof imageQuerySchema>,
  ) {
    return new StreamableFile(await this.media.read(session.workspaceId, id, query.w), {
      type: 'image/webp',
    });
  }

  private async require(workspaceId: string, id: string) {
    const product = await this.products.find(workspaceId, id);
    if (!product) throw notFound('product');
    return product;
  }
}
