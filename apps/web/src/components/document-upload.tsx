'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { documentKinds, type ProductDocument } from '@traceproduct/contracts';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  Field,
  FileUpload,
  Input,
  Select,
} from '@traceproduct/ui';
import { useState, type FormEvent } from 'react';
import { api, messageOf } from '@/lib/api';
import { documentKindLabels } from '@/lib/labels';

export const useDocuments = () =>
  useQuery({
    queryKey: ['documents'],
    queryFn: () => api<{ items: ProductDocument[] }>('/documents'),
  });

interface Props {
  onClose: () => void;
  onUploaded: (document: ProductDocument) => void;
}

export function DocumentUploadDialog({ open, ...props }: Props & { open: boolean }) {
  return (
    <Dialog open={open} title="Subir documento" onClose={props.onClose}>
      <UploadForm {...props} />
    </Dialog>
  );
}

function UploadForm({ onClose, onUploaded }: Props) {
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<ProductDocument['kind']>('certificate');
  const [submitted, setSubmitted] = useState(false);
  const upload = useMutation({
    mutationFn: (source: File) => {
      const form = new FormData();
      form.append('title', title.trim());
      form.append('kind', kind);
      form.append('file', source);
      return api<ProductDocument>('/documents', { form });
    },
    onSuccess: async (document) => {
      await queryClient.invalidateQueries({ queryKey: ['documents'] });
      onUploaded(document);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    // The editor may contain this dialog inside its own form.
    event.stopPropagation();
    setSubmitted(true);
    if (file && title.trim()) upload.mutate(file);
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      {upload.isError && <Alert tone="danger">{messageOf(upload.error)}</Alert>}
      <FileUpload
        label="Archivo"
        help="PDF, PNG, JPG o texto, hasta 10 MB."
        accept=".pdf,.png,.jpg,.jpeg,.txt"
        file={file}
        error={submitted && !file ? 'Selecciona un archivo.' : undefined}
        onSelect={setFile}
      />
      <Field
        label="Título"
        help="Es el nombre que verá el público si lo publicas."
        required
        error={submitted && !title.trim() ? 'Escribe un título.' : undefined}
      >
        {(props) => (
          <Input {...props} value={title} onChange={(event) => setTitle(event.target.value)} />
        )}
      </Field>
      <Field label="Tipo">
        {(props) => (
          <Select
            {...props}
            value={kind}
            onChange={(event) => setKind(event.target.value as ProductDocument['kind'])}
          >
            {documentKinds.map((value) => (
              <option key={value} value={value}>
                {documentKindLabels[value]}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" loading={upload.isPending}>
          Subir documento
        </Button>
      </DialogActions>
    </form>
  );
}
