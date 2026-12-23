import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  Drawer,
  DrawerBody,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@oakoss/ui/components/ui/overlays/drawer';

const stops = Array.from({ length: 24 }, (_, index) => `Stop ${index + 1}`);

export function DrawerHeights() {
  return (
    <div className="not-prose">
      <DrawerTrigger>
        <Button variant="outline">Show route</Button>
        <Drawer snapPoints={[240, '60%']}>
          <DrawerHeader>
            <DrawerTitle>Route 12</DrawerTitle>
            <DrawerDescription>24 stops, 48 minutes.</DrawerDescription>
          </DrawerHeader>
          <DrawerBody>
            <ol className="flex flex-col gap-3">
              {stops.map((stop) => (
                <li key={stop}>{stop}</li>
              ))}
            </ol>
          </DrawerBody>
        </Drawer>
      </DrawerTrigger>
    </div>
  );
}
