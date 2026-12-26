import {
  Progress,
  ProgressTrack,
} from '@oakoss/ui/components/ui/feedback/progress';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  FileField,
  FileItem,
} from '@oakoss/ui/components/ui/inputs/file-field/file-field';
import { useEffect, useState } from 'react';

export function FileFieldProgress() {
  const [percent, setPercent] = useState<number>();
  const isUploading = percent !== undefined && percent < 100;
  // Stands in for your own upload.
  useEffect(() => {
    const timer = setInterval(() => {
      if (isUploading) setPercent((value = 0) => value + 10);
    }, 300);
    return () => {
      clearInterval(timer);
    };
  }, [isUploading]);
  return (
    <div className="not-prose flex max-w-md flex-col items-start gap-4">
      <FileField
        allowsMultiple
        isDisabled={isUploading}
        label="Documents"
        onChange={() => {
          setPercent(undefined);
        }}
        renderItem={(item) => (
          <FileItem {...item}>
            {percent === undefined ? null : (
              <Progress
                aria-label={`Uploading ${item.file.name}`}
                className="mt-1"
                value={percent}
              >
                <ProgressTrack />
              </Progress>
            )}
          </FileItem>
        )}
      />
      <Button
        isDisabled={isUploading}
        onPress={() => {
          setPercent(0);
        }}
      >
        Upload
      </Button>
    </div>
  );
}
