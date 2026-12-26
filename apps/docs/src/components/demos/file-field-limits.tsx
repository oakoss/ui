import { FileField } from '@oakoss/ui/components/ui/inputs/file-field/file-field';

export function FileFieldLimits() {
  return (
    <FileField
      acceptedFileTypes={['image/*', '.pdf']}
      allowsMultiple
      className="not-prose max-w-md"
      description="Up to 3 photos or PDFs, 5 MB each."
      label="Evidence"
      maxFiles={3}
      maxFileSize={5_000_000}
    />
  );
}
