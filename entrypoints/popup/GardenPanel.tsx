import { useEffect, useState } from 'react';
import { t } from '../../shared/i18n';
import type { PetState } from '../../shared/contracts/state';
import { harvestCount, isUnlocked, plantKinds, plants, viewPot, type PlantKind } from '../../shared/contracts/garden';
import { sendGarden } from '../../shared/messaging/state';
import { PlantArt } from './PlantArt';
import './garden.css';

const stageLines = ['gardenSeed', 'gardenSprout', 'gardenLeaves', 'gardenBud', 'gardenBloom'] as const;

// 다락방 창가 화분을 돌보는 칸. 자란 정도는 저장한 시각으로 계산하고, 열려 있는 동안 1분마다 다시 본다.
export function useMinuteClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

export function GardenPanel({ state, id }: { state: PetState; id: string }) {
  const now = useMinuteClock();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const garden = state.garden, pot = garden?.pot, view = pot && viewPot(pot, now);

  async function act(payload: Parameters<typeof sendGarden>[1], done?: string) {
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await sendGarden(state, payload);
      if (done) setNotice(done);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('careError'));
    } finally { setBusy(false); }
  }

  return <section id={id} className="garden-panel" aria-labelledby={id + '-title'}>
    <h3 id={id + '-title'}>{t('gardenTitle')}</h3>
    {view ? <div className="garden-pot">
      <div className="garden-art"><PlantArt kind={view.pot.kind} stage={view.stage} /></div>
      <div>
        <p className="garden-name"><b>{t(plants[view.pot.kind].label)}</b> {t(stageLines[view.stage])}</p>
        <div className="garden-growth" role="progressbar" aria-label={t('gardenGrowth')}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(view.progress * 100)}>
          <span style={{ width: `${view.progress * 100}%` }} />
        </div>
        {view.bloomed ? <button type="button" className="primary" disabled={busy}
          onClick={() => void act({ action: 'harvest' }, t('gardenHarvested', t(plants[view.pot.kind].label)) + ' ' +
            t('gardenTickets', plants[view.pot.kind].tickets))}>{t('gardenHarvest')}</button>
          : <button type="button" className="secondary" disabled={busy || view.wateredToday}
            onClick={() => void act({ action: 'water' })}>{view.wateredToday ? t('gardenWateredToday') : t('gardenWater')}</button>}
        {!view.bloomed && <p className="garden-note">{t('gardenWaterHint')}</p>}
      </div>
    </div> : <>
      <p className="garden-note">{t('gardenEmpty')}</p>
      <ul className="garden-seeds">{plantKinds.map((kind: PlantKind) => {
        const open = isUnlocked(garden, kind), info = plants[kind];
        return <li key={kind}>
          <button type="button" className="secondary" disabled={busy || !open}
            aria-describedby={open ? undefined : id + '-lock-' + kind} onClick={() => void act({ action: 'plant', kind })}>
            <PlantArt kind={kind} stage={4} />
            <b>{t(info.label)}</b>
            <small>{t('gardenDays', info.days)}</small>
          </button>
          {!open && <small id={id + '-lock-' + kind} className="garden-lock">{t('gardenUnlock', info.unlock)}</small>}
        </li>;
      })}</ul>
    </>}
    <p className="garden-feedback" role="status">{notice}</p>
    {error && <p role="alert">{error}</p>}
    {harvestCount(garden) > 0 && <p className="garden-shelf">{t('gardenShelf')}{' '}
      {plantKinds.filter(kind => garden?.harvests?.[kind]).map(kind => `${t(plants[kind].label)} ×${garden!.harvests![kind]}`).join(', ')}</p>}
  </section>;
}
