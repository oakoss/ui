import {
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@oakoss/ui/components/ui/data/item';
import {
  ItemList,
  ItemListItem,
} from '@oakoss/ui/components/ui/data/item-list';

const albums = [
  { count: '24 photos', id: 'farm', title: 'The farm' },
  { count: '9 photos', id: 'crossing', title: 'The crossing' },
];

export function ItemListGrid() {
  return (
    <ItemList aria-label="Albums" className="not-prose" layout="grid">
      {albums.map(({ count, id, title }) => (
        <ItemListItem href={`#${id}`} id={id} key={id} variant="outline">
          <ItemMedia variant="image">
            <span className="size-full bg-muted" />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>{title}</ItemTitle>
            <ItemDescription>{count}</ItemDescription>
          </ItemContent>
        </ItemListItem>
      ))}
    </ItemList>
  );
}
