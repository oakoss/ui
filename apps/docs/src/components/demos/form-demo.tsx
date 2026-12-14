import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  FieldGroup,
  FieldLegend,
  FieldSet,
} from '@oakoss/ui/components/ui/inputs/field';
import { Form, FormActions } from '@oakoss/ui/components/ui/inputs/form';
import { Select, SelectItem } from '@oakoss/ui/components/ui/inputs/select';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import { useState } from 'react';

export function FormDemo() {
  const [saved, setSaved] = useState<string>();

  return (
    <Form
      className="not-prose max-w-sm"
      onSubmit={(event) => {
        event.preventDefault();
        // Under aria validation the submit goes through with errors showing,
        // so the handler checks the values, as a form library would.
        const data = new FormData(event.currentTarget);
        const name = data.get('name');
        if (typeof name !== 'string' || name.trim() === '') return;
        const team = data.get('team');
        if (typeof team === 'string' && team !== '') setSaved(name.trim());
      }}
      validationBehavior="aria"
    >
      <p className="text-sm text-muted-foreground">
        Fields marked with an asterisk (*) are required.
      </p>
      <ProfileFields />
      <FormActions>
        <Button type="submit">Save</Button>
        <Button type="reset" variant="outline">
          Reset
        </Button>
      </FormActions>
      <p aria-live="polite" className="text-sm">
        {saved === undefined ? null : `Saved ${saved}.`}
      </p>
    </Form>
  );
}

function ProfileFields() {
  return (
    <FieldSet>
      <FieldLegend>Profile</FieldLegend>
      <FieldGroup>
        <TextField
          isRequired
          label="Name"
          name="name"
          validate={(value) =>
            value.trim() === '' ? 'Enter your name.' : undefined
          }
        />
        <TextField label="Job title" name="title" />
        <Select isRequired label="Team" name="team">
          <SelectItem id="design">Design</SelectItem>
          <SelectItem id="engineering">Engineering</SelectItem>
          <SelectItem id="research">Research</SelectItem>
        </Select>
      </FieldGroup>
    </FieldSet>
  );
}
