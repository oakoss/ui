import {
  Timeline,
  TimelineContent,
  TimelineDate,
  TimelineItem,
  TimelineMarker,
} from '@oakoss/ui/components/ui/data/timeline';

export function TimelineDemo() {
  return (
    <Timeline aria-label="Rose Bell" className="not-prose max-w-md">
      <TimelineItem>
        <TimelineDate>
          <time dateTime="1868">1868</time>
        </TimelineDate>
        <TimelineMarker />
        <TimelineContent>
          <p className="font-medium">Birth</p>
          <p>Recorded in the parish register at Franklin.</p>
        </TimelineContent>
      </TimelineItem>
      <TimelineItem>
        <TimelineDate>
          <time dateTime="1889">1889</time>
        </TimelineDate>
        <TimelineMarker />
        <TimelineContent>
          <p className="font-medium">Marriage to Thomas Bell</p>
          <p>The license names both sets of parents.</p>
        </TimelineContent>
      </TimelineItem>
      <TimelineItem>
        <TimelineDate>
          <time dateTime="1931">1931</time>
        </TimelineDate>
        <TimelineMarker />
        <TimelineContent>
          <p className="font-medium">Death</p>
          <p>Buried beside Thomas in Nashville.</p>
        </TimelineContent>
      </TimelineItem>
    </Timeline>
  );
}
