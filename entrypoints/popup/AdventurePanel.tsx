import { useEffect, useId, useState } from 'react';
import { formatLocale, t } from '../../shared/i18n';
import type { PetState } from '../../shared/contracts/state';
import { hasCompanion, projectCompanion, type CompanionId } from '../../shared/contracts/companions';
import { hasReturned, placeIds, places, tripIds, trips, type Adventure, type TripId } from '../../shared/contracts/adventure';
import { levelUp } from '../../shared/contracts/levels';
import { sendAdventure } from '../../shared/messaging/state';
import { SouvenirArt } from './SouvenirArt';
import './adventure.css';

function nameOf(state: PetState, id: CompanionId) {
  return hasCompanion(state, id) ? projectCompanion(state, id).pet.name : '';
}

function backAt(at: number, now: number) {
  const sameDay = new Date(at).toDateString() === new Date(now).toDateString();
  return new Intl.DateTimeFormat(formatLocale, { ...(!sameDay && { weekday: 'short' }), hour: 'numeric', minute: '2-digit' }).format(at);
}

// 수첩의 모험 탭. 모험은 프로필에 하나만 있고, 돌아왔는지는 시각으로 계산한다.
export function AdventurePanel({ base, friend }: { base: PetState; friend: PetState }) {
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const trip = base.adventure;
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!trip || hasReturned(trip, now)) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, trip.endsAt - Date.now()) + 50);
    return () => window.clearTimeout(timer);
  }, [trip, now]);

  async function act(payload: Parameters<typeof sendAdventure>[1], done?: (saved: PetState) => string) {
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const saved = await sendAdventure(base, payload);
      if (done) setNotice(done(saved));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('careError'));
    } finally { setBusy(false); }
  }

  function claim(adventure: Adventure) {
    const before = hasCompanion(base, adventure.id) ? projectCompanion(base, adventure.id).care.xp : 0;
    void act({ action: 'claim' }, saved => {
      const after = hasCompanion(saved, adventure.id) ? projectCompanion(saved, adventure.id).care.xp : before;
      const up = levelUp(adventure.id, before, after);
      return [t('adventureClaimed', t(places[adventure.place].souvenir)), t('adventureXp', trips[adventure.trip].xp), t('hatTicketEarned'),
        ...(up ? [t('levelUp', up.level), ...up.rewards.map(r => t('rewardNew', t(r.label)))] : [])].join(' ');
    });
  }

  const traveler = trip ? nameOf(base, trip.id) : friend.pet.name;
  return <section className="adventure-panel" aria-labelledby="adventure-title">
    <h2 id="adventure-title">{t('adventureTitle', traveler)}</h2>
    {trip && trip.id !== friend.pet.speciesId && <p className="adventure-note">{t('adventureOther', traveler)}</p>}
    {!trip && <>
      <p className="adventure-note">{t('adventureIntro')}</p>
      <div className="trip-choices">{tripIds.map((id: TripId) =>
        <button key={id} type="button" className="secondary" disabled={busy}
          onClick={() => void act({ action: 'start', speciesId: friend.pet.speciesId as CompanionId, trip: id })}>
          <b>{t(trips[id].label)}</b><small>{t('tripXp', trips[id].xp)}</small>
        </button>)}
      </div>
    </>}
    {trip && !hasReturned(trip, now) && <Journey trip={trip} now={now} busy={busy} onRecall={() => void act({ action: 'recall' })} />}
    {trip && hasReturned(trip, now) && <div className="adventure-return">
      <div className="return-art"><SouvenirArt place={trip.place} /></div>
      <div>
        <h3>{t('adventureBack')}</h3>
        <p>{t('adventureWent', t(places[trip.place].name))} {t(places[trip.place].story)}</p>
        <p className="return-gift">{t('adventureGift', t(places[trip.place].souvenir))}</p>
        <button type="button" className="primary" disabled={busy} onClick={() => claim(trip)}>{t('adventureClaim')}</button>
      </div>
    </div>}
    <p className="adventure-feedback" role="status">{notice}</p>
    {error && <p role="alert">{error}</p>}
    <Shelf owned={base.souvenirs ?? {}} />
  </section>;
}

function Journey({ trip, now, busy, onRecall }: { trip: Adventure; now: number; busy: boolean; onRecall: () => void }) {
  const progress = Math.min(1, Math.max(0, (now - trip.startedAt) / (trip.endsAt - trip.startedAt)));
  const note = useId();
  return <div className="adventure-journey">
    <p className="journey-state"><b>{t('adventureAway')}</b> {t('adventureBackAt', backAt(trip.endsAt, now))}</p>
    <div className="journey-trail" aria-hidden="true">
      <span className="journey-walker" style={{ insetInlineStart: `calc(${progress * 100}% - 9px)` }} />
    </div>
    <p className="adventure-note">{t('adventureSecret')}</p>
    <button type="button" className="secondary" disabled={busy} aria-describedby={note} onClick={onRecall}>{t('adventureRecall')}</button>
    <p id={note} className="adventure-note">{t('adventureRecallNote')}</p>
  </div>;
}

function Shelf({ owned }: { owned: Partial<Record<string, number>> }) {
  const found = placeIds.filter(id => owned[id]).length;
  return <section className="souvenir-shelf" aria-labelledby="shelf-title">
    <h3 id="shelf-title">{t('shelfTitle')} <small>{found}/{placeIds.length}</small></h3>
    <ul>{placeIds.map(id => {
      const count = owned[id] ?? 0;
      // 못 받은 칸은 물음표만 보이고, 화면 낭독기에는 아직 못 받았다고 알린다.
      return <li key={id} data-found={count > 0 || undefined} aria-label={count > 0 ? undefined : t('shelfUnknown')}>
        <SouvenirArt place={id} />
        <span aria-hidden={count > 0 ? undefined : true}>{count > 0 ? t(places[id].souvenir) : '?'}</span>
        {count > 1 && <small>×{count}</small>}
      </li>;
    })}</ul>
  </section>;
}
