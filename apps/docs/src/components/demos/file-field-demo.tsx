import { FileField } from '@oakoss/ui/components/ui/inputs/file-field/file-field';

export function FileFieldDemo() {
  return (
    <FileField
      acceptedFileTypes={['image/*']}
      allowsMultiple
      className="not-prose max-w-md"
      description="Scans and photographs of the record."
      label="Photos"
    />
  );
}
