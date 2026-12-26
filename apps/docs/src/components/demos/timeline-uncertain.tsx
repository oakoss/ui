import {
  Timeline,
  TimelineContent,
  TimelineDate,
  TimelineItem,
  TimelineMarker,
} from '@oakoss/ui/components/ui/data/timeline';

export function TimelineUncertain() {
  return (
    <Timeline aria-label="Alex Bell" className="not-prose max-w-md">
      <TimelineItem line="dashed">
        <TimelineDate>
          <time dateTime="1891">1891</time>
        </TimelineDate>
        <TimelineMarker />
        <TimelineContent>
          <p className="font-medium">Birth</p>
          <p>The family tree gives a year. The day and place are unknown.</p>
        </TimelineContent>
      </TimelineItem>
      <TimelineItem line="none">
        <TimelineDate>about 1904</TimelineDate>
        <TimelineMarker variant="outline" />
        <TimelineContent>
          <p className="font-medium">Moved to Nashville, probably</p>
          <p>Jo remembers the move. No record confirms it.</p>
        </TimelineContent>
      </TimelineItem>
      <TimelineItem>
        <TimelineDate>between 1909 and 1912</TimelineDate>
        <TimelineMarker variant="outline" />
        <TimelineContent>
          <p className="font-medium">Worked as a clerk, date uncertain</p>
          <p>Two city directories list him. The years between are missing.</p>
        </TimelineContent>
      </TimelineItem>
      <TimelineItem>
        <TimelineDate>
          <time dateTime="1950">1950</time>
        </TimelineDate>
        <TimelineMarker />
        <TimelineContent>
          <p className="font-medium">Death</p>
          <p>The certificate is on file.</p>
        </TimelineContent>
      </TimelineItem>
    </Timeline>
  );
}
