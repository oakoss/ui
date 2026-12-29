import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Form, FormActions } from '@oakoss/ui/components/ui/inputs/form';
import { PartialDateField } from '@oakoss/ui/components/ui/inputs/partial-date-field/partial-date-field';
import { useState } from 'react';

export function PartialDateFieldForm() {
  const [sent, setSent] = useState('');
  return (
    <Form
      className="not-prose w-full max-w-sm"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setSent(JSON.stringify(Object.fromEntries(data)));
      }}
      validationBehavior="aria"
    >
      <PartialDateField
        allowsUnreadText
        dateName="date"
        label="Date"
        name="dateText"
      />
      <FormActions>
        <Button type="submit">Save</Button>
        <Button type="reset" variant="outline">
          Reset
        </Button>
      </FormActions>
      <p className="text-sm" role="status">
        {sent === '' ? null : `The form sent ${sent}`}
      </p>
    </Form>
  );
}
