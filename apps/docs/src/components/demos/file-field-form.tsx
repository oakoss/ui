import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { FileField } from '@oakoss/ui/components/ui/inputs/file-field/file-field';
import { Form, FormActions } from '@oakoss/ui/components/ui/inputs/form';
import { useState } from 'react';

export function FileFieldForm() {
  const [sent, setSent] = useState('');
  return (
    <Form
      className="not-prose max-w-md"
      onSubmit={(event) => {
        event.preventDefault();
        const files = new FormData(event.currentTarget).getAll('scan');
        setSent(
          files
            .map((file) => (file instanceof File ? file.name : ''))
            .join(', '),
        );
      }}
    >
      <FileField isRequired label="Scan" name="scan" />
      <FormActions>
        <Button type="submit">Attach</Button>
        <Button type="reset" variant="outline">
          Clear
        </Button>
      </FormActions>
      <p className="text-sm" role="status">
        {sent === '' ? null : `The form sent ${sent}`}
      </p>
    </Form>
  );
}
