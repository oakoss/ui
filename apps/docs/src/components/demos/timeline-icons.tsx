import * as Icon from '@oakoss/ui/components/icons';
import {
  Timeline,
  TimelineContent,
  TimelineDate,
  TimelineItem,
  TimelineMarker,
} from '@oakoss/ui/components/ui/data/timeline';

export function TimelineIcons() {
  return (
    <Timeline aria-label="Source activity" className="not-prose max-w-md">
      <TimelineItem>
        <TimelineDate>2 March</TimelineDate>
        <TimelineMarker>
          <Icon.Plus />
        </TimelineMarker>
        <TimelineContent>
          <p className="font-medium">Jo added the census page</p>
          <p>Private copy, uploaded from a phone.</p>
        </TimelineContent>
      </TimelineItem>
      <TimelineItem>
        <TimelineDate>5 March</TimelineDate>
        <TimelineMarker>
          <Icon.Check />
        </TimelineMarker>
        <TimelineContent>
          <p className="font-medium">Sam reviewed the reading</p>
          <p>No changes to the transcription.</p>
        </TimelineContent>
      </TimelineItem>
    </Timeline>
  );
}
