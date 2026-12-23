import { Button } from '@oakoss/ui/components/ui/inputs/button';
import { TextField } from '@oakoss/ui/components/ui/inputs/text-field';
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@oakoss/ui/components/ui/overlays/drawer';

export function DrawerDemo() {
  return (
    <div className="not-prose">
      <DrawerTrigger>
        <Button variant="outline">Edit profile</Button>
        <Drawer>
          <DrawerHeader>
            <DrawerTitle>Edit profile</DrawerTitle>
            <DrawerDescription>
              Changes save when you press Save.
            </DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="flex flex-col gap-4">
            <TextField defaultValue="Ada Lovelace" label="Name" />
            <TextField
              defaultValue="ada@example.com"
              label="Email"
              type="email"
            />
          </DrawerBody>
          <DrawerFooter>
            <DrawerClose>Cancel</DrawerClose>
            <DrawerClose intent="primary" variant="solid">
              Save
            </DrawerClose>
          </DrawerFooter>
        </Drawer>
      </DrawerTrigger>
    </div>
  );
}
