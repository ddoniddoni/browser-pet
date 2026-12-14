import { useId } from 'react';
import { t, uiLanguage } from '../../shared/i18n';
import type { PetState } from '../../shared/contracts/state';
import { viewWishes, wishBonusXp } from '../../shared/contracts/wishes';

// 하루 세 가지 소원과 연속 기록. 진행은 Background가 세고, 이 카드는 읽기만 한다.
export function WishPanel({ state, now }: { state: PetState; now: number }) {
  const id = useId();
  const view = viewWishes(state, now);
  const open = view.wishes.filter(item => !item.done).map(item => item.wish.kind);
  // 아직 남은 소원에 필요한 안내만 보여 준다. 일본어는 문장 사이에 공백을 넣지 않는다.
  const hints = [
    ...(open.includes('play') || open.includes('highfive') ? [t('wishHintPage')] : []),
    ...(open.includes('walk') ? [t('wishHintWalk')] : []),
  ];
  return <section className="wish-card" aria-labelledby={id} data-done={view.allDone || undefined}>
    <div className="wish-heading">
      <h3 id={id}>{t('wishTitle')}</h3>
      {view.streak > 0 && <span className="wish-streak">{t('wishStreak', view.streak)}</span>}
    </div>
    <ul>{view.wishes.map(({ wish, count, done }) =>
      <li key={wish.kind} data-done={done || undefined}>
        <span className="wish-check" aria-hidden="true" />
        <span className="wish-name">{t(wish.label)}</span>
        <span className="wish-count">{done ? t('wishDoneMark') : `${count}/${wish.goal}`}</span>
      </li>)}
    </ul>
    <p className="wish-note">{view.allDone ? t('wishAllDone') : t('wishBonusNote', wishBonusXp)}</p>
    {hints.length > 0 && <p className="wish-hint">{hints.join(uiLanguage === 'ja' ? '' : ' ')}</p>}
  </section>;
}
