import { t, formatLocale } from '../../shared/i18n';
import { useEffect, useRef, useState } from 'react';
import type { PetState } from '../../shared/contracts/state';
import { projectCompanion, type CompanionId } from '../../shared/contracts/companions';
import { settleCare, type CareAction } from '../../shared/contracts/care';
import { CareIcon } from './CareIcon';
import { careForPet } from '../../shared/messaging/state';
import { levelUp } from '../../shared/contracts/levels';
import { LevelPanel } from './LevelPanel';
import { WishPanel } from './WishPanel';
import { wishNews, wishText } from '../../shared/contracts/wishes';

type Feedback =
  | { kind: 'idle' }
  | { kind: 'pending'; action: CareAction }
  | { kind: 'done' | 'error'; text: string };

function Gauge({ label, value }: { label: string; value: number }) {
  const shown = Math.round(value);
  return (
    <div className="care-gauge">
      <span aria-hidden="true">{label}</span>
      <meter aria-label={label} min={0} max={100} value={shown}>{shown}/100</meter>
      <span className="reading" aria-hidden="true"><b>{shown}</b><small> / 100</small></span>
    </div>
  );
}

// 돌봄 응답의 상태에서 같은 친구의 경험치를 읽어 레벨이 올랐는지 알려 준다.
function levelUpText(speciesId: string, before: number, saved: PetState) {
  const after = projectCompanion(saved, speciesId as CompanionId).care.xp;
  const up = levelUp(speciesId, before, after);
  if (!up) return '';
  return [t('levelUp', up.level), ...up.rewards.map(reward => t('rewardNew', t(reward.label)))].join(' ');
}

export function CarePanel({ state }: { state: PetState }) {
  const [now, setNow] = useState(() => Date.now());
  const [feedback, setFeedback] = useState<Feedback>({ kind: 'idle' });
  const sending = useRef(false);
  // 팝업이 열린 동안만 시간에 따른 표시를 갱신한다. 저장은 행동을 누를 때만 요청한다.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const care = settleCare(state.care, now);

  async function act(action: CareAction) {
    if (sending.current) return;
    sending.current = true;
    setFeedback({ kind: 'pending', action });
    try {
      const reply = await careForPet(state, action);
      const fed = action === 'feed';
      const base = reply.careReward === 'granted'
        ? fed ? t('fed') : t('petted')
        : fed ? t('feedCooldown')
          : t('petCooldown');
      const news = wishNews(state, reply.state, Date.now());
      const text = [base, news && wishText(news), levelUpText(state.pet.speciesId, state.care.xp, reply.state)].filter(Boolean).join(' ');
      setFeedback({ kind: 'done', text });
      setNow(Date.now());
    } catch (error) {
      setFeedback({ kind: 'error', text: error instanceof Error ? error.message : t('careError') });
    } finally {
      sending.current = false;
    }
  }

  return (
    <section className="care-panel" aria-labelledby="care-title">
      <div className="care-heading">
        <h2 id="care-title">{t('speciesCare', state.pet.name)}</h2>
        <span>{t('totalXp')} <b>{care.xp.toLocaleString(formatLocale)} XP</b></span>
      </div>
      <div className="care-pair">
        <Gauge label={t('fullness')} value={care.satiety} />
        <Gauge label={t('mood')} value={care.mood} />
      </div>
      <LevelPanel xp={care.xp} speciesId={state.pet.speciesId} />
      <div className="care-actions">
        <button type="button" className="secondary" disabled={feedback.kind === 'pending'}
          onClick={() => void act('feed')}><CareIcon kind="food"/>{t('feed')}</button>
        <button type="button" className="secondary" disabled={feedback.kind === 'pending'}
          onClick={() => void act('pet')}><CareIcon kind="pet"/>{t('petAction')}</button>
      </div>
      <p className="care-feedback" role="status">{feedback.kind === 'pending'
        ? feedback.action === 'feed' ? t('feeding') : t('petting')
        : feedback.kind === 'done' ? feedback.text : ''}</p>
      {feedback.kind === 'error' && <p role="alert">{feedback.text}</p>}
      <WishPanel state={state} now={now} />
    </section>
  );
}
