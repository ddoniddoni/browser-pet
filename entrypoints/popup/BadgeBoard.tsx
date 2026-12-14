import { useId, useState } from 'react';
import { formatLocale, t } from '../../shared/i18n';
import type { PetState } from '../../shared/contracts/state';
import { badgeIds, badgeRules, progressOf, type BadgeId } from '../../shared/contracts/badges';
import { BadgeArt } from './BadgeArt';
import './badges.css';

const dayFormat = new Intl.DateTimeFormat(formatLocale, { month: 'short', day: 'numeric' });
const freshFor = 24 * 60 * 60 * 1000;

// 앨범 탭의 배지판. 받은 배지는 받은 날을, 아직인 배지는 조건과 진행도를 보여 준다.
export function BadgeBoard({ state }: { state: PetState }) {
  const title = useId();
  const [openedAt] = useState(() => Date.now());
  const earned = badgeIds.filter(id => state.badges?.[id]);
  // 받은 배지를 앞에, 받지 못한 배지는 원래 순서대로 뒤에 둔다.
  const order: BadgeId[] = [...earned, ...badgeIds.filter(id => !state.badges?.[id])];

  return <section className="badge-board" aria-labelledby={title}>
    <div className="badge-head">
      <h3 id={title}>{t('badgeTitle')}</h3>
      <span>{t('badgeCount', earned.length + ' / ' + badgeIds.length)}</span>
    </div>
    <ul>{order.map(id => {
      const rule = badgeRules[id];
      const at = state.badges?.[id];
      const have = progressOf(state, id);
      return <li key={id} data-badge={id} data-earned={!!at}>
        <BadgeArt group={rule.group} earned={!!at} />
        <strong>{t(rule.label)}</strong>
        <small>{t(rule.hint)}</small>
        {at ? <time dateTime={new Date(at).toISOString()}>{t('badgeOn', dayFormat.format(at))}</time>
          : <span className="badge-progress" aria-label={t('badgeLocked')}>
            {rule.need > 1 && <meter min={0} max={rule.need} value={have} />}
            {have.toLocaleString(formatLocale)} / {rule.need.toLocaleString(formatLocale)}
          </span>}
        {at && openedAt - at < freshFor && <span className="badge-new">{t('badgeNew')}</span>}
      </li>;
    })}</ul>
  </section>;
}

// 팝업을 연 뒤에 받은 배지를 어느 탭에서든 알려 준다.
export function BadgeNews({ state }: { state: PetState }) {
  const [known] = useState(() => badgeIds.filter(id => state.badges?.[id]));
  const [closed, setClosed] = useState<BadgeId[]>([]);
  const fresh = badgeIds.filter(id => state.badges?.[id] && !known.includes(id) && !closed.includes(id));
  if (!fresh.length) return null;
  return <div className="badge-news" role="status">
    <BadgeArt group={badgeRules[fresh[0]!].group} earned />
    <p>{t('badgeEarned', fresh.map(id => t(badgeRules[id].label)).join(', '))}</p>
    <button type="button" aria-label={t('badgeClose')} onClick={() => setClosed(list => [...list, ...fresh])}>×</button>
  </div>;
}
