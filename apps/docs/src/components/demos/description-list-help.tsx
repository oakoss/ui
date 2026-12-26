import {
  DescriptionList,
  DescriptionListDetails,
  DescriptionListItem,
  DescriptionListTerm,
} from '@oakoss/ui/components/ui/data/description-list';
import { ContextualHelp } from '@oakoss/ui/components/ui/overlays/contextual-help';

export function DescriptionListHelp() {
  return (
    <DescriptionList orientation="horizontal">
      <DescriptionListItem>
        <DescriptionListTerm>
          Informant{' '}
          <ContextualHelp helpLabel="About informants">
            The person who gave the census taker the answers.
          </ContextualHelp>
        </DescriptionListTerm>
        <DescriptionListDetails>Not named in the record</DescriptionListDetails>
      </DescriptionListItem>
      <DescriptionListItem>
        <DescriptionListTerm>Enumerated</DescriptionListTerm>
        <DescriptionListDetails>
          <time dateTime="1910-04-18">18 April 1910</time>
        </DescriptionListDetails>
      </DescriptionListItem>
    </DescriptionList>
  );
}
