import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { announce } from '@oakoss/ui/lib/announce';
import { useState } from 'react';

const records = ['1880 census', '1900 census', '1910 census'];

export function AnnounceDemo() {
  const [isNewestFirst, setIsNewestFirst] = useState(false);
  return (
    <div className="not-prose flex flex-col items-start gap-3 text-sm">
      <Button
        onPress={() => {
          setIsNewestFirst(!isNewestFirst);
          announce(isNewestFirst ? 'Oldest first' : 'Newest first');
        }}
        variant="outline"
      >
        Reverse order
      </Button>
      <ol>
        {(isNewestFirst ? records.toReversed() : records).map((record) => (
          <li key={record}>{record}</li>
        ))}
      </ol>
    </div>
  );
}
