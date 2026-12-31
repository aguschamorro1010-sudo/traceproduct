'use client';

import { Button, Field, Input } from '@traceproduct/ui';
import { useState } from 'react';

export function SearchField({
  label,
  value,
  onSearch,
}: {
  label: string;
  value: string;
  onSearch: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(text.trim());
      }}
      className="flex min-w-64 flex-1 items-end gap-2 sm:max-w-md"
    >
      <Field label={label} className="flex-1">
        {(props) => (
          <Input
            {...props}
            type="search"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              if (event.target.value === '' && value) onSearch('');
            }}
          />
        )}
      </Field>
      <Button type="submit" variant="secondary">
        Buscar
      </Button>
    </form>
  );
}
