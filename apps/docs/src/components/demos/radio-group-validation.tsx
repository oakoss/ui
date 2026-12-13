import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  RadioGroup,
  RadioGroupItem,
} from '@oakoss/ui/components/ui/inputs/radio-group';
import { Form } from 'react-aria-components';

export function RadioGroupValidation() {
  return (
    <Form
      className="not-prose flex flex-col items-start gap-4"
      onSubmit={(event) => {
        event.preventDefault();
      }}
      validationBehavior="aria"
    >
      <RadioGroup
        isRequired
        label="Delivery"
        name="delivery"
        requiredLabel="Choose a delivery speed."
      >
        <RadioGroupItem value="standard">Standard</RadioGroupItem>
        <RadioGroupItem value="express">Express</RadioGroupItem>
      </RadioGroup>
      <Button type="submit">Continue</Button>
    </Form>
  );
}
