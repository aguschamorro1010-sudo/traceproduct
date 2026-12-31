'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  productInputSchema,
  type Category,
  type ProductDetail,
  type ProductInput,
} from '@traceproduct/contracts';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  Field,
  Input,
  Select,
  Textarea,
} from '@traceproduct/ui';
import { useForm } from 'react-hook-form';
import { api, ApiError, messageOf } from '@/lib/api';
import { countryOptions } from '@/lib/format';

export const useCategories = () =>
  useQuery({
    queryKey: ['categories'],
    queryFn: () => api<{ items: Category[] }>('/categories'),
    staleTime: Infinity,
  });

interface Props {
  product?: ProductDetail;
  onClose: () => void;
  onSaved: (product: ProductDetail) => void;
}

/** Creates a product, or edits the one it receives. */
export function ProductDialog({ open, ...props }: Props & { open: boolean }) {
  return (
    <Dialog
      open={open}
      title={props.product ? 'Editar producto' : 'Crear producto'}
      onClose={props.onClose}
    >
      <ProductForm {...props} />
    </Dialog>
  );
}

function ProductForm({ product, onClose, onSaved }: Props) {
  const categories = useCategories();
  const queryClient = useQueryClient();
  const { register, handleSubmit, setError, formState } = useForm<ProductInput>({
    resolver: zodResolver(productInputSchema),
    defaultValues: {
      sku: product?.sku ?? '',
      name: product?.name ?? '',
      description: product?.description ?? '',
      categoryId: product?.categoryId ?? '',
      manufacturingCountry: product?.manufacturingCountry ?? null,
    },
  });
  const { errors } = formState;
  const save = useMutation({
    mutationFn: (json: ProductInput) =>
      product
        ? api<ProductDetail>(`/products/${product.id}`, { method: 'PATCH', json })
        : api<ProductDetail>('/products', { json }),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ['products'] });
      onSaved(saved);
    },
    onError: (error) => {
      if (error instanceof ApiError && ['sku_taken', 'invalid_sku'].includes(error.code)) {
        setError('sku', { message: error.message }, { shouldFocus: true });
      }
    },
  });
  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit((values) => save.mutate(values))(event)}
      className="flex flex-col gap-4"
    >
      {save.isError && !errors.sku && <Alert tone="danger">{messageOf(save.error)}</Alert>}
      <Field label="Nombre" required error={errors.name?.message}>
        {(props) => <Input {...props} {...register('name')} />}
      </Field>
      <Field label="SKU" help="Único en tu empresa." required error={errors.sku?.message}>
        {(props) => (
          <Input {...props} className="font-mono" autoComplete="off" {...register('sku')} />
        )}
      </Field>
      <Field label="Categoría" required error={errors.categoryId?.message}>
        {(props) => (
          // The key applies the default value once the options have arrived.
          <Select
            key={categories.data ? 'ready' : 'loading'}
            {...props}
            {...register('categoryId')}
          >
            <option value="">Selecciona una categoría</option>
            {categories.data?.items.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="País de fabricación" error={errors.manufacturingCountry?.message}>
        {(props) => (
          <Select
            {...props}
            {...register('manufacturingCountry', { setValueAs: (value) => value || null })}
          >
            <option value="">Sin indicar</option>
            {countryOptions.map(({ code, name }) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Descripción interna" error={errors.description?.message}>
        {(props) => <Textarea {...props} {...register('description')} />}
      </Field>
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending}>
          {product ? 'Guardar cambios' : 'Crear producto'}
        </Button>
      </DialogActions>
    </form>
  );
}
