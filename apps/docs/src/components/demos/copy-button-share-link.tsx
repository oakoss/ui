import { CopyButton } from '@oakoss/ui/components/ui/inputs/copy-button';
import { FieldLabel } from '@oakoss/ui/components/ui/inputs/field';
import { Input } from '@oakoss/ui/components/ui/inputs/input';
import {
  InputGroup,
  InputGroupAddon,
} from '@oakoss/ui/components/ui/inputs/input-group';
import { TextField } from 'react-aria-components';

const link = 'https://example.com/people/thomas-bell';

export function CopyButtonShareLink() {
  return (
    <TextField
      className="not-prose flex w-full max-w-sm flex-col gap-2"
      isReadOnly
      value={link}
    >
      <FieldLabel>Share link</FieldLabel>
      <InputGroup>
        <Input />
        <InputGroupAddon align="inline-end">
          <CopyButton aria-label="Copy share link" size="icon-sm" text={link} />
        </InputGroupAddon>
      </InputGroup>
    </TextField>
  );
}
