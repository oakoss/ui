import {
  DescriptionList,
  DescriptionListDetails,
  DescriptionListItem,
  DescriptionListTerm,
} from '@oakoss/ui/components/ui/data/description-list';
import { CopyButton } from '@oakoss/ui/components/ui/inputs/copy-button';

export function CopyButtonRecord() {
  return (
    <DescriptionList orientation="horizontal">
      <DescriptionListItem>
        <DescriptionListTerm>Record</DescriptionListTerm>
        <DescriptionListDetails>
          1910 United States census
        </DescriptionListDetails>
      </DescriptionListItem>
      <DescriptionListItem>
        <DescriptionListTerm>Reference</DescriptionListTerm>
        <DescriptionListDetails>
          T624-1496-0118{' '}
          <CopyButton
            aria-label="Copy reference"
            intent="neutral"
            size="icon-sm"
            text="T624-1496-0118"
            variant="ghost"
          />
        </DescriptionListDetails>
      </DescriptionListItem>
    </DescriptionList>
  );
}
