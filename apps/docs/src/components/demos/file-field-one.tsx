import { FileField } from '@oakoss/ui/components/ui/inputs/file-field/file-field';

export function FileFieldOne() {
  return (
    <FileField
      acceptedFileTypes={['.ged', '.gedcom']}
      className="not-prose max-w-md"
      description="A GEDCOM file from another family tree program."
      label="Family tree"
    />
  );
}
