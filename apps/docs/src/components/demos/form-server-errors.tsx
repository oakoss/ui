import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { Form, FormActions } from '@oakoss/ui/components/ui/inputs/form';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import { useState } from 'react';

type Result = { errors: Record<string, string>; username?: string };

export function FormServerErrors() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPending, setIsPending] = useState(false);
  const [username, setUsername] = useState<string>();

  const submit = async (data: FormData) => {
    setIsPending(true);
    const result = await signUp(data);
    setIsPending(false);
    setErrors(result.errors);
    setUsername(result.username);
  };

  return (
    <Form
      className="not-prose max-w-sm"
      isPending={isPending}
      onSubmit={(event) => {
        event.preventDefault();
        void submit(new FormData(event.currentTarget));
      }}
      validationBehavior="aria"
      validationErrors={errors}
    >
      <TextField
        description="Try “ada”, which is taken."
        label="Username"
        name="username"
      />
      <FormActions>
        <Button type="submit">Sign up</Button>
      </FormActions>
      <p aria-live="polite" className="text-sm">
        {username === undefined ? null : `Signed up as ${username}.`}
      </p>
    </Form>
  );
}

// Stands in for a request to your server.
async function signUp(data: FormData): Promise<Result> {
  await new Promise((resolve) => {
    setTimeout(resolve, 800);
  });
  const value = data.get('username');
  const username = typeof value === 'string' ? value.trim() : '';
  if (username === '') return { errors: { username: 'Enter a username.' } };
  if (username.toLowerCase() === 'ada') {
    return { errors: { username: 'That username is taken.' } };
  }
  return { errors: {}, username };
}
