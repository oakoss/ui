import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Form, FormActions } from '@oakoss/ui/components/ui/inputs/form';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';

const tooShort = (value: string) =>
  value.length > 0 && value.length < 3 ? 'Use at least 3 characters.' : null;

export function FormErrorTiming() {
  return (
    <Form
      className="not-prose max-w-sm"
      onSubmit={(event) => {
        event.preventDefault();
      }}
      validationBehavior="aria"
    >
      <TextField
        description="Its error waits until you leave the field."
        label="Username"
        name="username"
        validate={tooShort}
      />
      <TextField
        description="Its error shows as you type."
        errorTiming="change"
        label="Nickname"
        name="nickname"
        validate={tooShort}
      />
      <FormActions>
        <Button type="submit">Save</Button>
      </FormActions>
    </Form>
  );
}
