import { toast } from '@oakoss/ui/components/ui/feedback/toast/toast';
import { CopyButton } from '@oakoss/ui/components/ui/inputs/copy-button';

export function CopyButtonToast() {
  return (
    <CopyButton
      // The toast says it instead.
      failedLabel=""
      onResult={(result) => {
        if (result === 'copied') return;
        toast.destructive('Couldn’t copy the citation', {
          description: 'Select the text and copy it yourself.',
        });
      }}
      text="1910 United States census, Nashville, Tennessee, sheet 4"
      variant="outline"
    >
      Copy citation
    </CopyButton>
  );
}
