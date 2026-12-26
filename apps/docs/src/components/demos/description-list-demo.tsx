import {
  DescriptionList,
  DescriptionListDetails,
  DescriptionListItem,
  DescriptionListTerm,
} from '@oakoss/ui/components/ui/data/description-list';

export function DescriptionListDemo() {
  return (
    <DescriptionList>
      <DescriptionListItem>
        <DescriptionListTerm>Record</DescriptionListTerm>
        <DescriptionListDetails>
          1910 United States census
        </DescriptionListDetails>
      </DescriptionListItem>
      <DescriptionListItem>
        <DescriptionListTerm>Place</DescriptionListTerm>
        <DescriptionListDetails>
          Nashville, Davidson County, Tennessee
        </DescriptionListDetails>
      </DescriptionListItem>
      <DescriptionListItem>
        <DescriptionListTerm>Household</DescriptionListTerm>
        <DescriptionListDetails>14 Pine Street, sheet 4</DescriptionListDetails>
      </DescriptionListItem>
    </DescriptionList>
  );
}
