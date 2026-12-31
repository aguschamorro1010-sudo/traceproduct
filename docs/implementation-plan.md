# Plan de implementación

Fuente de verdad: `TraceProduct_especificacion_producto_arquitectura_UX.pdf`.

## Mapa de archivos

```
apps/web        Next.js: aplicación privada, portal /p/{reference}, Storybook, E2E
apps/api        NestJS: módulos con presentation / application / domain / infrastructure
apps/worker     BullMQ: importaciones, sincronización ERP, QR en lote, exportaciones
packages/domain         reglas puras: estados, composición, plantillas, permisos, circuito
packages/contracts      esquemas Zod compartidos; de ellos se deriva OpenAPI
packages/ui             tokens y componentes accesibles
packages/configuration  lectura validada de variables de entorno
database        migraciones SQL versionadas, ejecutor y semilla Luna Textiles
infrastructure  Dockerfiles y servicios locales sin Docker
```

## Decisiones

| Tema           | Decisión                                                                                  | Registro |
| -------------- | ----------------------------------------------------------------------------------------- | -------- |
| Persistencia   | Repositorios PostgreSQL con SQL y migraciones versionadas (alternativa admitida a Prisma) | ADR 0001 |
| Sesión y roles | Puerto `SessionService`; adaptador de demostración firmado con HMAC                       | ADR 0002 |
| Multi-tenant   | `workspaceId` obligatorio en los repositorios y claves foráneas compuestas                | ADR 0002 |
| Versiones      | Instantánea pública congelada al publicar; trigger de inmutabilidad                       | ADR 0003 |
| Concurrencia   | Contador `revision` por versión; `expectedRevision` en el PATCH                           | ADR 0003 |
| Trabajos       | PostgreSQL es la fuente de verdad del estado; BullMQ solo transporta                      | ADR 0004 |
| Validación     | Zod único para entradas y OpenAPI                                                         | ADR 0005 |

## Supuestos donde el PDF marca límites

- **Autenticación y borde.** El PDF los difiere. La sesión de demostración permite elegir un
  perfil sin contraseña, se activa con `DEMO_AUTH_ENABLED` y no es apta para producción.
  Se añaden 401 y 403 a la lista de códigos.
- **Regulación.** La plantilla `textile` 1.0 es una decisión de producto. El aviso de que no
  certifica cumplimiento (UE 2024/1781 u otras normas) aparece en editor, portal y documentación.
- **«Requiere cambios».** El modelo del PDF tiene cinco estados, por lo que es una transición
  que devuelve la misma versión a `draft` con una nota, no un sexto estado.
- **Endpoints ausentes.** El contrato no incluye aprobar, solicitar cambios ni archivar, aunque
  los estados los requieren. Se añaden y se marcan como extensiones en `api-contract.md`.
- **Límites comerciales.** Los planes muestran consumo; no bloquean operaciones.

## Fases

1 Fundamentos · 2 Pasaportes · 3 Portal público · 4 Integraciones · 5 Experiencia empresarial ·
6 Portafolio. Cada fase cierra con tipos, lint y pruebas.
