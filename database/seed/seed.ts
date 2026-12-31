import { createHash } from 'node:crypto';
import { buildPublicSnapshot, textileTemplateV1, type PassportStatus } from '@traceproduct/domain';
import { storeProductImage, type ObjectStorage } from '@traceproduct/storage';
import type { Database } from '../src/database.js';
import { garmentSvg, type Garment } from './garment-image.js';

/** Stable ids make the demo reproducible and easy to reference from tests. */
export const seedId = (name: string): string => {
  const hex = createHash('sha256').update(`traceproduct:${name}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

const DAY = 86_400_000;
const luna = seedId('workspace:luna');

const categories = [
  ['tshirts', 'Camisetas'],
  ['shirts', 'Camisas'],
  ['knitwear', 'Punto'],
  ['trousers', 'Pantalones'],
  ['accessories', 'Accesorios'],
  ['other', 'Otras prendas'],
] as const;

const suppliers = [
  ['Fiação do Minho', 'PT', 'contacto@fiacao-minho.example'],
  ['Hilaturas Ter', 'ES', 'ventas@hilaturas-ter.example'],
  ['Baltic Linen Mill', 'LT', 'sales@baltic-linen.example'],
] as const;

const materials = [
  ['Algodón', 'PT', 'Fiação do Minho'],
  ['Algodón orgánico', 'PT', 'Fiação do Minho'],
  ['Poliéster', 'ES', 'Hilaturas Ter'],
  ['Poliéster reciclado', 'ES', 'Hilaturas Ter'],
  ['Lino', 'LT', 'Baltic Linen Mill'],
  ['Lana', 'ES', 'Hilaturas Ter'],
  ['Elastano', 'ES', 'Hilaturas Ter'],
] as const;

type Composition = readonly (readonly [name: string, percentage: string])[];
type Stage = PassportStatus | null;

interface SeedProduct {
  sku: string;
  name: string;
  category: (typeof categories)[number][0];
  garment: Garment;
  color: string;
  colorName: string;
  country: string;
  composition: Composition;
  stage: Stage;
}

const row = (
  sku: string,
  name: string,
  category: SeedProduct['category'],
  garment: Garment,
  color: string,
  colorName: string,
  country: string,
  composition: Composition,
  stage: Stage,
): SeedProduct => ({
  sku,
  name,
  category,
  garment,
  color,
  colorName,
  country,
  composition,
  stage,
});

const cottonBlend: Composition = [
  ['Algodón', '80'],
  ['Poliéster', '20'],
];
const organic: Composition = [['Algodón orgánico', '100']];
const linen: Composition = [
  ['Lino', '55'],
  ['Algodón', '45'],
];
const wool: Composition = [
  ['Lana', '70'],
  ['Poliéster reciclado', '30'],
];
const stretch: Composition = [
  ['Algodón', '98'],
  ['Elastano', '2'],
];

const products: SeedProduct[] = [
  row(
    'LUN-TS-001',
    'Camiseta Luna',
    'tshirts',
    'tshirt',
    '#126B63',
    'Verde',
    'PT',
    cottonBlend,
    'published',
  ),
  row(
    'LUN-TS-002',
    'Camiseta Marea',
    'tshirts',
    'tshirt',
    '#5B87A6',
    'Azul',
    'PT',
    organic,
    'published',
  ),
  row(
    'LUN-TS-003',
    'Camiseta Brisa',
    'tshirts',
    'tshirt',
    '#E9E2D0',
    'Crudo',
    'PT',
    organic,
    'published',
  ),
  row(
    'LUN-TS-004',
    'Camiseta Alba',
    'tshirts',
    'tshirt',
    '#D9A79A',
    'Rosa',
    'ES',
    cottonBlend,
    'published',
  ),
  row(
    'LUN-TS-005',
    'Camiseta Cala',
    'tshirts',
    'tshirt',
    '#C9B458',
    'Mostaza',
    'ES',
    cottonBlend,
    'in_review',
  ),
  row(
    'LUN-TS-006',
    'Camiseta Duna',
    'tshirts',
    'tshirt',
    '#B98B62',
    'Arena',
    'PT',
    organic,
    'draft',
  ),
  row(
    'LUN-CA-001',
    'Camisa Faro',
    'shirts',
    'shirt',
    '#F2F1EB',
    'Blanco',
    'PT',
    linen,
    'published',
  ),
  row(
    'LUN-CA-002',
    'Camisa Ribera',
    'shirts',
    'shirt',
    '#7FA08C',
    'Salvia',
    'PT',
    linen,
    'published',
  ),
  row(
    'LUN-CA-003',
    'Camisa Norte',
    'shirts',
    'shirt',
    '#34506B',
    'Marino',
    'ES',
    stretch,
    'published',
  ),
  row('LUN-CA-004', 'Camisa Olivo', 'shirts', 'shirt', '#7A8450', 'Oliva', 'PT', linen, 'approved'),
  row('LUN-CA-005', 'Camisa Umbra', 'shirts', 'shirt', '#5A5552', 'Grafito', 'ES', stretch, null),
  row(
    'LUN-PU-001',
    'Jersey Bruma',
    'knitwear',
    'sweater',
    '#A8B0B5',
    'Gris',
    'ES',
    wool,
    'published',
  ),
  row(
    'LUN-PU-002',
    'Jersey Tierra',
    'knitwear',
    'sweater',
    '#9A5B3F',
    'Teja',
    'ES',
    wool,
    'published',
  ),
  row(
    'LUN-PU-003',
    'Jersey Bosque',
    'knitwear',
    'sweater',
    '#2F5D4A',
    'Bosque',
    'PT',
    wool,
    'in_review',
  ),
  row(
    'LUN-PU-004',
    'Cárdigan Otoño',
    'knitwear',
    'sweater',
    '#B5713C',
    'Ocre',
    'PT',
    wool,
    'draft',
  ),
  row(
    'LUN-PA-001',
    'Pantalón Senda',
    'trousers',
    'trousers',
    '#6E6A58',
    'Caqui',
    'PT',
    stretch,
    'published',
  ),
  row(
    'LUN-PA-002',
    'Pantalón Costa',
    'trousers',
    'trousers',
    '#DDD3BE',
    'Piedra',
    'PT',
    linen,
    'published',
  ),
  row(
    'LUN-PA-003',
    'Pantalón Taller',
    'trousers',
    'trousers',
    '#2B3A4A',
    'Índigo',
    'ES',
    stretch,
    'approved',
  ),
  row(
    'LUN-PA-004',
    'Pantalón Valle',
    'trousers',
    'trousers',
    '#4E6B57',
    'Musgo',
    'ES',
    stretch,
    null,
  ),
  row(
    'LUN-AC-001',
    'Bufanda Niebla',
    'accessories',
    'scarf',
    '#C6CDD0',
    'Niebla',
    'ES',
    wool,
    'published',
  ),
  row(
    'LUN-AC-002',
    'Bufanda Brasa',
    'accessories',
    'scarf',
    '#B2472F',
    'Rojo',
    'ES',
    wool,
    'draft',
  ),
  row(
    'LUN-AC-003',
    'Bolsa Mercado',
    'accessories',
    'bag',
    '#D8C7A0',
    'Natural',
    'PT',
    organic,
    'published',
  ),
  row(
    'LUN-AC-004',
    'Bolsa Puerto',
    'accessories',
    'bag',
    '#3F6F8C',
    'Azul',
    'PT',
    organic,
    'in_review',
  ),
  row(
    'LUN-AC-005',
    'Pañuelo Lirio',
    'accessories',
    'scarf',
    '#8C79A8',
    'Lila',
    'PT',
    organic,
    null,
  ),
];

const texts = {
  commercialDescription: {
    es: 'Prenda de uso diario con patrón recto y costuras reforzadas.',
    en: 'Everyday garment with a straight cut and reinforced seams.',
    pt: 'Peça para o dia a dia com corte reto e costuras reforçadas.',
  },
  careInstructions: {
    es: 'Lavar a 30 °C con colores similares.\nNo usar lejía.\nSecar a la sombra.',
    en: 'Wash at 30 °C with similar colours.\nDo not bleach.\nDry in the shade.',
    pt: 'Lavar a 30 °C com cores semelhantes.\nNão usar lixívia.\nSecar à sombra.',
  },
  repairInstructions: {
    es: 'Las costuras se pueden rehacer con hilo de poliéster. Los botones son sustituibles.',
    en: 'Seams can be resewn with polyester thread. Buttons are replaceable.',
    pt: 'As costuras podem ser refeitas com linha de poliéster. Os botões são substituíveis.',
  },
  recyclingInstructions: {
    es: 'Retira botones y etiquetas y deposita la prenda en un contenedor textil.',
    en: 'Remove buttons and labels and place the garment in a textile collection bin.',
    pt: 'Retire botões e etiquetas e coloque a peça num contentor têxtil.',
  },
};
const publicFields = [
  'commercialDescription',
  'fabricWeight',
  'suppliers',
  'documents',
  'careInstructions',
  'repairInstructions',
  'recyclingInstructions',
];

const demoDocument = `Declaración de composición (documento ficticio)

Luna Textiles es una empresa inventada para la demostración de TraceProduct.
Este archivo no certifica el cumplimiento de ninguna norma.
`;

export async function isSeeded(database: Database): Promise<boolean> {
  return (await database.one('SELECT 1 FROM workspaces LIMIT 1')) !== null;
}

export async function seed(
  database: Database,
  storage: ObjectStorage,
  options: { reset?: boolean; now?: Date } = {},
): Promise<void> {
  const now = options.now ?? new Date();
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY);
  const insert = (table: string, values: Record<string, unknown>) => {
    const keys = Object.keys(values);
    return database.query(
      `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
      Object.values(values),
    );
  };

  const images = new Map(
    await Promise.all(
      products.map(
        async (product) =>
          [
            product.sku,
            await storeProductImage(storage, luna, garmentSvg(product.garment, product.color)),
          ] as const,
      ),
    ),
  );
  const documentKey = `workspaces/${luna}/documents/${seedId('document:composition')}`;
  await storage.put(documentKey, Buffer.from(demoDocument), 'text/plain');

  await database.run(async () => {
    if (options.reset) {
      await database.query(
        'TRUNCATE workspaces, categories, category_schemas RESTART IDENTITY CASCADE',
      );
      await database.query('ALTER SEQUENCE passport_reference_seq RESTART');
    }

    await insert('category_schemas', {
      template_category: 'textile',
      schema_version: textileTemplateV1.schemaVersion,
      definition: JSON.stringify(textileTemplateV1),
    });
    for (const [code, name] of categories) {
      await insert('categories', {
        id: seedId(`category:${code}`),
        code,
        name,
        template_category: 'textile',
      });
    }

    // The second workspace proves that data does not cross between companies.
    for (const [key, name, country, plan] of [
      ['luna', 'Luna Textiles', 'PT', 'business'],
      ['norte', 'Norte Atelier', 'ES', 'starter'],
    ] as const) {
      const id = seedId(`workspace:${key}`);
      await insert('workspaces', { id, name, country, default_locale: 'es' });
      await insert('subscriptions', { workspace_id: id, plan_code: plan });
      await insert('integration_connections', { workspace_id: id, system: 'demo-erp' });
    }
    for (const [workspace, reference, name, role] of [
      ['luna', 'admin-01', 'Inés Duarte', 'admin'],
      ['luna', 'product-04', 'Marco Silva', 'product_manager'],
      ['luna', 'materials-07', 'Elena Prats', 'materials_lead'],
      ['luna', 'reviewer-12', 'Tomás Reis', 'reviewer'],
      ['luna', 'operator-03', 'Nadia Costa', 'integration_operator'],
      ['norte', 'admin-01', 'Leo Ferrer', 'admin'],
    ] as const) {
      await insert('members', {
        id: seedId(`member:${workspace}:${reference}`),
        workspace_id: seedId(`workspace:${workspace}`),
        reference,
        name,
        role,
      });
    }

    for (const [name, country, email] of suppliers) {
      await insert('suppliers', {
        id: seedId(`supplier:${name}`),
        workspace_id: luna,
        name,
        country,
        contact_email: email,
      });
    }
    for (const [name, country, supplier] of materials) {
      await insert('materials', {
        id: seedId(`material:${name}`),
        workspace_id: luna,
        name,
        origin_country: country,
        supplier_id: seedId(`supplier:${supplier}`),
      });
    }
    const documentId = seedId('document:composition');
    await insert('documents', {
      id: documentId,
      workspace_id: luna,
      title: 'Declaración de composición',
      kind: 'other',
      file_name: 'declaracion-composicion.txt',
      content_type: 'text/plain',
      size_bytes: Buffer.byteLength(demoDocument),
      object_key: documentKey,
      created_by: 'materials-07',
      created_at: daysAgo(80),
    });

    const lookups = {
      materials: new Map(materials.map(([name]) => [seedId(`material:${name}`), { name }])),
      suppliers: new Map(
        suppliers.map(([name, country]) => [seedId(`supplier:${name}`), { name, country }]),
      ),
      documents: new Map([[documentId, { title: 'Declaración de composición', kind: 'other' }]]),
    };

    for (const [index, product] of products.entries()) {
      const productId = seedId(`product:${product.sku}`);
      const createdAt = daysAgo(75 - index);
      const imageReference = images.get(product.sku)!;
      await insert('products', {
        id: productId,
        workspace_id: luna,
        sku: product.sku,
        name: product.name,
        description: `${product.name} en ${product.colorName.toLowerCase()}. Producto ficticio.`,
        category_id: seedId(`category:${product.category}`),
        manufacturing_country: product.country,
        image_reference: imageReference,
        created_at: createdAt,
        updated_at: createdAt,
      });
      for (const size of ['S', 'M', 'L']) {
        const variantId = seedId(`variant:${product.sku}:${size}`);
        await insert('variants', {
          id: variantId,
          product_id: productId,
          color: product.colorName,
          size,
          variant_sku: `${product.sku}-${size}`,
        });
        if (size === 'M') {
          await insert('batches', { variant_id: variantId, batch_number: `L26-${100 + index}` });
        }
      }
      for (const [name, percentage] of product.composition) {
        await insert('product_materials', {
          product_id: productId,
          material_id: seedId(`material:${name}`),
          workspace_id: luna,
          percentage,
        });
      }
      if (!product.stage) continue;

      const hero = index === 0;
      const passportId = seedId(`passport:${product.sku}`);
      await insert('passports', {
        id: passportId,
        workspace_id: luna,
        product_id: productId,
        public_reference: `TP-${String(124 + index).padStart(6, '0')}`,
        created_at: createdAt,
      });

      const addVersion = async (
        version: number,
        status: PassportStatus,
        composition: Composition,
        at: Date,
      ) => {
        const content: Record<string, unknown> = {
          fiberComposition: composition.map(([name, percentage]) => ({
            materialId: seedId(`material:${name}`),
            percentage,
            component: 'Principal',
          })),
          manufacturingCountry: product.country,
        };
        if (status !== 'draft' || hero) {
          Object.assign(content, texts, {
            fabricWeight: '180 g/m², punto liso',
            suppliers: [
              seedId(`supplier:${materials.find(([name]) => name === composition[0]![0])![2]}`),
            ],
            documents: [documentId],
          });
        }
        const isPublic = status === 'published' || status === 'archived';
        const id = seedId(`version:${product.sku}:${version}`);
        await insert('passport_versions', {
          id,
          passport_id: passportId,
          version_number: version,
          template_category: 'textile',
          schema_version: textileTemplateV1.schemaVersion,
          content: JSON.stringify(content),
          field_sources: JSON.stringify({ fiberComposition: 'Ficha técnica del proveedor' }),
          public_fields: publicFields,
          public_content: isPublic
            ? JSON.stringify(
                buildPublicSnapshot({
                  template: textileTemplateV1,
                  content,
                  publicFields,
                  product: { name: product.name, imageReference },
                  brand: { name: 'Luna Textiles', defaultLocale: 'es' },
                  ...lookups,
                }),
              )
            : null,
          status,
          reviewed_by: isPublic || status === 'approved' ? 'reviewer-12' : null,
          published_at: isPublic ? at : null,
          created_at: at,
          updated_at: at,
          updated_by: 'product-04',
        });
        if (content['documents']) {
          await insert('document_links', { passport_version_id: id, document_id: documentId });
        }
        const log = (event: string, actor: string) =>
          insert('activity_events', {
            workspace_id: luna,
            event,
            entity_type: 'passport',
            entity_id: passportId,
            version,
            actor_reference: actor,
            details: JSON.stringify({ name: product.name }),
            occurred_at: at,
          });
        await log('passport.draft_created', 'product-04');
        if (status !== 'draft') await log('passport.review_requested', 'product-04');
        if (isPublic || status === 'approved') await log('passport.approved', 'reviewer-12');
        if (isPublic) {
          await log('passport.published', 'reviewer-12');
          await insert('publication_events', {
            event: 'passport.published',
            passport_id: passportId,
            version,
            actor_reference: 'reviewer-12',
            occurred_at: at,
          });
        }
        if (status === 'published') {
          await database.query('UPDATE passports SET current_version_id = $1 WHERE id = $2', [
            id,
            passportId,
          ]);
        }
      };

      if (hero) {
        await addVersion(1, 'archived', [['Algodón', '100']], daysAgo(70));
        await addVersion(
          2,
          'published',
          [
            ['Algodón', '85'],
            ['Poliéster', '15'],
          ],
          daysAgo(40),
        );
        await addVersion(3, 'draft', product.composition, daysAgo(2));
      } else {
        await addVersion(1, product.stage, product.composition, daysAgo(62 - index * 2));
      }

      if (product.stage === 'published') {
        for (let day = 0; day < Math.min(60, 60 - index * 2); day += 1) {
          for (const [source, locale, weight] of [
            ['qr', 'es', 6],
            ['qr', 'pt', 3],
            ['link', 'en', 2],
          ] as const) {
            // Deterministic variation: the same seed always draws the same chart.
            const noise = createHash('sha256')
              .update(`${product.sku}:${day}:${locale}`)
              .digest()[0]!;
            const views = Math.round((noise / 255) * weight * (hero ? 4 : 1));
            if (!views) continue;
            await insert('passport_view_stats', {
              passport_id: passportId,
              version: hero ? (day < 40 ? 2 : 1) : 1,
              day: daysAgo(day).toISOString().slice(0, 10),
              source,
              locale,
              views,
            });
          }
        }
      }
    }
  });
}
