import * as Icon from '@oakoss/ui/components/icons';
import { Badge } from '@oakoss/ui/components/ui/data/badge';
import {
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@oakoss/ui/components/ui/data/item';
import {
  ItemList,
  ItemListItem,
} from '@oakoss/ui/components/ui/data/item-list';
import { Button } from '@oakoss/ui/components/ui/inputs/button';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oakoss/ui/components/ui/overlays/dropdown-menu';
import { useState } from 'react';

const library = [
  {
    excerpt: 'Brandt, Anna, widow, dressmaker, 14 Mill Street.',
    id: 'directory',
    locator: 'Page 42, second column',
    status: 'Reviewed',
    title: 'City directory, 1904',
  },
  {
    excerpt: 'We arrived on the Tuesday, and Father met us at the station.',
    id: 'letter',
    locator: 'Sheet 1, front',
    status: 'Needs review',
    title: 'Letter to Anna',
  },
  {
    excerpt: 'Baptized 3 May, daughter of Karl and Marie.',
    id: 'register',
    locator: 'Entry 118',
    status: 'Reviewed',
    title: 'Parish register',
  },
];

export function ItemListDemo() {
  const [sources, setSources] = useState(library);
  const [isComparing, setIsComparing] = useState(false);
  const [picked, setPicked] = useState(() => new Set<string>());
  const toggleComparing = () => {
    setIsComparing((is) => !is);
    setPicked(new Set());
  };
  const remove = (id: string) => {
    setSources((all) => all.filter((source) => source.id !== id));
    setPicked((all) => new Set([...all].filter((key) => key !== id)));
  };
  return (
    <div className="not-prose flex w-full max-w-xl flex-col items-start gap-4">
      <Button onPress={toggleComparing} size="sm" variant="outline">
        {isComparing ? 'Stop comparing' : 'Compare two'}
      </Button>
      <ItemList
        aria-label="Sources"
        maxSelected={2}
        onSelectionChange={setPicked}
        selectedKeys={picked}
        selectionMode={isComparing ? 'multiple' : 'none'}
      >
        {sources.map((source) => (
          <SourceRow
            key={source.id}
            onDelete={() => {
              remove(source.id);
            }}
            source={source}
          />
        ))}
      </ItemList>
    </div>
  );
}

function SourceRow({
  onDelete,
  source: { excerpt, id, locator, status, title },
}: {
  onDelete: () => void;
  source: (typeof library)[number];
}) {
  return (
    <ItemListItem href={`#${id}`} id={id} size="sm" variant="outline">
      <ItemMedia variant="icon">
        <Icon.File />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{title}</ItemTitle>
        <ItemDescription>{locator}</ItemDescription>
        <ItemDescription>{excerpt}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Badge variant="outline">{status}</Badge>
        <DropdownMenuTrigger>
          <Button
            aria-label={`Options for ${title}`}
            intent="neutral"
            size="icon-sm"
            variant="ghost"
          >
            <Icon.Ellipsis />
          </Button>
          <DropdownMenu>
            <DropdownMenuItem onAction={onDelete}>Delete</DropdownMenuItem>
          </DropdownMenu>
        </DropdownMenuTrigger>
      </ItemActions>
    </ItemListItem>
  );
}
