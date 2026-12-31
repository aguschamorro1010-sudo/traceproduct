import { Body, Controller, Get, Inject, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  listOf,
  materialInputSchema,
  materialSchema,
  supplierInputSchema,
  supplierSchema,
} from '@traceproduct/contracts';
import type { z } from 'zod';
import type { SessionContext } from '../../../shared/actor.js';
import { Endpoint } from '../../../shared/http/endpoint.js';
import { CurrentSession } from '../../../shared/http/session.guard.js';
import { idPipe, ZodPipe } from '../../../shared/http/zod-pipe.js';
import { ManageMaterials } from '../application/manage-materials.use-case.js';
import { MATERIAL_REPOSITORY, type MaterialRepository } from '../domain/material.repository.js';

type MaterialBody = z.output<typeof materialInputSchema>;
type SupplierBody = z.output<typeof supplierInputSchema>;

@ApiTags('materials')
@Controller()
export class MaterialsController {
  constructor(
    @Inject(MATERIAL_REPOSITORY) private readonly materials: MaterialRepository,
    @Inject(ManageMaterials) private readonly manage: ManageMaterials,
  ) {}

  @Get('materials')
  @Endpoint({
    summary: 'Listar materiales.',
    access: 'workspace:read',
    response: listOf(materialSchema),
    extension: true,
  })
  async listMaterials(@CurrentSession() session: SessionContext) {
    return { items: await this.materials.listMaterials(session.workspaceId) };
  }

  @Post('materials')
  @Endpoint({
    summary: 'Crear material.',
    access: 'material:write',
    status: 201,
    body: materialInputSchema,
    response: materialSchema,
    errors: [409, 422],
    extension: true,
  })
  createMaterial(
    @CurrentSession() session: SessionContext,
    @Body(new ZodPipe(materialInputSchema)) body: MaterialBody,
  ) {
    return this.manage.saveMaterial(session, body);
  }

  @Put('materials/:id')
  @Endpoint({
    summary: 'Actualizar material.',
    access: 'material:write',
    body: materialInputSchema,
    response: materialSchema,
    errors: [404, 409, 422],
    extension: true,
  })
  updateMaterial(
    @CurrentSession() session: SessionContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(materialInputSchema)) body: MaterialBody,
  ) {
    return this.manage.saveMaterial(session, body, id);
  }

  @Get('suppliers')
  @Endpoint({
    summary: 'Listar proveedores.',
    access: 'workspace:read',
    response: listOf(supplierSchema),
    extension: true,
  })
  async listSuppliers(@CurrentSession() session: SessionContext) {
    return { items: await this.materials.listSuppliers(session.workspaceId) };
  }

  @Post('suppliers')
  @Endpoint({
    summary: 'Crear proveedor.',
    access: 'material:write',
    status: 201,
    body: supplierInputSchema,
    response: supplierSchema,
    errors: [409],
    extension: true,
  })
  createSupplier(
    @CurrentSession() session: SessionContext,
    @Body(new ZodPipe(supplierInputSchema)) body: SupplierBody,
  ) {
    return this.manage.saveSupplier(session, body);
  }

  @Put('suppliers/:id')
  @Endpoint({
    summary: 'Actualizar proveedor.',
    access: 'material:write',
    body: supplierInputSchema,
    response: supplierSchema,
    errors: [404, 409],
    extension: true,
  })
  updateSupplier(
    @CurrentSession() session: SessionContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(supplierInputSchema)) body: SupplierBody,
  ) {
    return this.manage.saveSupplier(session, body, id);
  }
}
