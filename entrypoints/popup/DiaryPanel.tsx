import { useId, useState } from 'react';
import { formatLocale, t, uiLanguage } from '../../shared/i18n';
import type { PetState } from '../../shared/contracts/state';
import { projectCompanion, type CompanionId } from '../../shared/contracts/companions';
import { places } from '../../shared/contracts/adventure';
import { hats, type HatId } from '../../shared/contracts/hats';
import { plants } from '../../shared/contracts/garden';
import { localDay, wishKinds, type WishKind } from '../../shared/contracts/wishes';
import { diaryFriends, diaryMood, type DiaryDay } from '../../shared/contracts/diary';
import './diary.css';

const actLines = {
  pet: 'diaryPet', feed: 'diaryFeed', play: 'diaryPlay', highfive: 'diaryHighFive', walk: 'diaryWalk',
} as const satisfies Record<WishKind, string>;
const moodStamps = { cozy: 'diaryCozy', busy: 'diaryBusy', festive: 'diaryFestive' } as const;
const moodEnds = { cozy: 'diaryEndCozy', busy: 'diaryEndBusy', festive: 'diaryEndFestive' } as const;
const gap = uiLanguage === 'ja' ? '' : ' ';
const names = (list: HatId[]) => list.map(hat => t(hats[hat].label)).join(', ');

function dateOf(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return new Intl.DateTimeFormat(formatLocale, { month: 'long', day: 'numeric', weekday: 'short' })
    .format(new Date(y!, m! - 1, d!, 12));
}

// 친구 한 명이 그날 한 일을 한 문단으로 쓴다.
function friendLines(page: DiaryDay, id: CompanionId) {
  const acts = page.acts?.[id] ?? {};
  return [
    ...wishKinds.filter(kind => acts[kind]).map(kind => t(actLines[kind], acts[kind]!)),
    ...(page.trips ?? []).filter(trip => trip.id === id).map(trip => t('diaryTrip', t(places[trip.place].name))),
    ...(page.levels ?? []).filter(level => level.id === id).map(level => t('levelUp', level.level)),
  ].join(gap);
}

// 돌봄 탭 아래의 다락방 일기. Background가 적어 둔 장을 날짜별로 넘겨 읽는다.
export function DiaryPanel({ state }: { state: PetState }) {
  const title = useId();
  const [today] = useState(() => localDay(Date.now()));
  const written = state.diary ?? [];
  const pages: DiaryDay[] = written.at(-1)?.day === today ? written : [...written, { day: today }];
  const [chosen, setChosen] = useState<string | null>(null);
  const index = Math.max(0, chosen ? pages.findIndex(page => page.day === chosen) : pages.length - 1);
  const page = pages[index] ?? pages.at(-1)!;
  const friends = diaryFriends(state, page);
  const empty = !friends.length && !page.hats && !page.wishes && !page.pouch && !page.sowed && !page.watered && !page.blooms;
  const mood = diaryMood(page);
  // 복주머니에서 받은 한정 모자와 뽑기로 나온 모자를 나눠 적는다.
  const gifts = (page.hats ?? []).filter(hat => hats[hat].rarity === 'seasonal');
  const drawn = (page.hats ?? []).filter(hat => hats[hat].rarity !== 'seasonal');
  const go = (step: number) => setChosen(pages[index + step]?.day ?? null);

  return <section className="diary-card" aria-labelledby={title}>
    <div className="diary-head">
      <h3 id={title}>{t('diaryTitle')}</h3>
      <div className="diary-turn">
        <button type="button" aria-label={t('diaryPrev')} disabled={index === 0} onClick={() => go(-1)}>‹</button>
        <span aria-live="polite">{page.day === today ? t('diaryToday') : dateOf(page.day)}</span>
        <button type="button" aria-label={t('diaryNext')} disabled={index >= pages.length - 1} onClick={() => go(1)}>›</button>
      </div>
    </div>
    <div className="diary-page">
      {empty ? <p className="diary-empty">{t('diaryEmpty')}</p> : <>
        <span className="diary-stamp" data-mood={mood} role="img" aria-label={t('diaryMood', t(moodStamps[mood]))}>{t(moodStamps[mood])}</span>
        <ul>
          {friends.map(id => <li key={id}><b className="diary-name">{projectCompanion(state, id).pet.name}</b>{' '}{friendLines(page, id)}</li>)}
          {page.pouch && <li>{t('diaryPouch')}{gifts.length > 0 && gap + t('diaryPouchHat', names(gifts))}</li>}
          {drawn.length > 0 && <li>{t('diaryHat', names(drawn))}</li>}
          {page.blooms && <li>{t('diaryBloom', page.blooms.map(kind => t(plants[kind].label)).join(', '))}</li>}
          {page.sowed && <li>{t('diarySowed', t(plants[page.sowed].label))}</li>}
          {page.watered && <li>{t('diaryWatered')}</li>}
          {page.wishes && <li>{t('diaryWishes', page.wishes)}</li>}
        </ul>
        <p className="diary-end">{t(moodEnds[mood])}</p>
      </>}
    </div>
  </section>;
}
