import { memoryKinds, type MemoryCard, type MemoryKind } from '../../shared/contracts/keepsakes';
import { t, formatLocale } from '../../shared/i18n';
import { MemoryPicture, memoryTitles } from './MemoryPicture';
import type { RoomDecorator } from './useRoomDecorator';

const dateFormat = new Intl.DateTimeFormat(formatLocale, { dateStyle: 'medium' });

type AlbumProps = { cards: MemoryCard[]; picture: MemoryKind | null; decor: RoomDecorator };

// 수첩 탭에서는 모은 카드 수를 머리말로 두고 바로 펼쳐 보여 준다.
export function MemoryAlbumPage(props: AlbumProps) {
  return <div className="memory-album" data-page>
    <p className="album-progress">{t('albumProgress', props.cards.length + ' / ' + memoryKinds.length)}</p>
    <Souvenirs {...props} />
  </div>;
}

function Souvenirs({ cards, picture, decor }: AlbumProps) {
  return cards.length ? <ul className="souvenirs">{cards.map(card => <li key={card.kind} className="souvenir">
        <MemoryPicture card={card}/>
        <div className="souvenir-caption"><strong>{t(memoryTitles[card.kind])}</strong><span dir="auto">{card.name}</span>
          <time dateTime={card.day}>{dateFormat.format(new Date(card.day + 'T12:00:00'))}</time></div>
        <button type="button" className="souvenir-hang" data-framed={picture === card.kind} disabled={decor.busy} aria-label={t(picture === card.kind ? 'roomUnhang' : 'roomHang') + ': ' + t(memoryTitles[card.kind])}
          onClick={() => void decor.change({ picture: picture === card.kind ? null : card.kind })}>
          {t(picture === card.kind ? 'roomUnhang' : 'roomHang')}
        </button>
      </li>)}</ul> :
      <p className="album-empty">{t('albumEmpty')}</p>;
}
