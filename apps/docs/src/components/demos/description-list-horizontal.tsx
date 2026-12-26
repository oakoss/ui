import {
  DescriptionList,
  DescriptionListDetails,
  DescriptionListItem,
  DescriptionListTerm,
} from '@oakoss/ui/components/ui/data/description-list';

export function DescriptionListHorizontal() {
  return (
    <DescriptionList orientation="horizontal">
      <DescriptionListItem>
        <DescriptionListTerm>Repository</DescriptionListTerm>
        <DescriptionListDetails>
          Tennessee State Library and Archives
        </DescriptionListDetails>
      </DescriptionListItem>
      <DescriptionListItem>
        <DescriptionListTerm>Occupations</DescriptionListTerm>
        <DescriptionListDetails>Clerk, 1904</DescriptionListDetails>
        <DescriptionListDetails>Store manager, 1909</DescriptionListDetails>
      </DescriptionListItem>
      <DescriptionListItem>
        <DescriptionListTerm>Reference</DescriptionListTerm>
        <DescriptionListDetails>
          T624-1496-0118-3392746551
        </DescriptionListDetails>
      </DescriptionListItem>
      <DescriptionListItem>
        <DescriptionListTerm>Reviewed by</DescriptionListTerm>
        <DescriptionListDetails>Nobody yet</DescriptionListDetails>
      </DescriptionListItem>
    </DescriptionList>
  );
}
