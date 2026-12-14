import { useId, useState } from 'react';
import { t } from '../../shared/i18n';
import type { PetState } from '../../shared/contracts/state';
import { maxPouches, pouchHats, viewPouch } from '../../shared/contracts/new-year';
import { hats } from '../../shared/contracts/hats';
import { openNewYearPouch } from '../../shared/messaging/state';
import './new-year.css';

// 새해 주간에만 돌봄 탭에 나오는 복주머니. 열면 Background가 뽑기권과 한정 모자를 넣어 준다.
export function NewYearCard({ state }: { state: PetState }) {
  const title = useId();
  const [now] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const view = viewPouch(state, now);
  if (!view) return null;
  const hat = view.today ? pouchHats[view.opened] : undefined;

  async function open() {
    if (busy) return;
    setBusy(true); setError('');
    try { await openNewYearPouch(state); }
    catch (reason) { setError(reason instanceof Error ? reason.message : t('careError')); }
    finally { setBusy(false); }
  }

  return <section className="pouch-card" aria-labelledby={title} data-open={view.today || undefined}>
    <PouchArt open={view.today} />
    <div className="pouch-body">
      <h3 id={title}>{t('pouchTitle')} <small>{t('pouchCount', `${view.opened}/${maxPouches}`)}</small></h3>
      {view.today ? <div role="status">
        <p className="pouch-fortune"><b>{t('pouchFortuneLabel')}</b> {t(view.fortune!)}</p>
        <p>{t('pouchTicket')}</p>
        {hat && <p className="pouch-hat">{t('pouchHat', t(hats[hat].label))}</p>}
        <p className="pouch-note">{view.opened < maxPouches ? t('pouchTomorrow') : t('pouchLast')}</p>
      </div> : <>
        <p>{t('pouchIntro')}</p>
        <button type="button" className="primary" disabled={busy} onClick={() => void open()}>{t('pouchOpen')}</button>
      </>}
      {!view.today && view.nextHat && <p className="pouch-note">{t('pouchHatHint')}</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  </section>;
}

function PouchArt({ open }: { open: boolean }) {
  return <svg className="pouch-art" viewBox="0 0 64 64" aria-hidden="true">
    {open && <g className="pouch-sparks" fill="#f4be52">
      <path d="M32 2l1.5 4 4 1.5-4 1.5L32 13l-1.5-4-4-1.5 4-1.5z" />
      <circle cx="16" cy="12" r="1.8" /><circle cx="48" cy="11" r="1.8" />
    </g>}
    {open && <rect x="24" y="9" width="16" height="11" rx="2" fill="#f0c45c" stroke="#b98a2c" strokeWidth="1.2" transform="rotate(-8 32 14)" />}
    <path d="M18 24c-6 6-9 14-9 21 0 10 10 15 23 15s23-5 23-15c0-7-3-15-9-21z" fill="#c8323c" stroke="#7d1f2a" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M14 50c6 3 12 4 18 4s12-1 18-4" stroke="#e86a6a" strokeWidth="2" fill="none" />
    <path d={open ? 'M17 24c4-5 9-7 15-7s11 2 15 7' : 'M20 24c3-3 7-4 12-4s9 1 12 4'} fill="#e4505a" stroke="#7d1f2a" strokeWidth="1.6" />
    <path d="M18 25h28" stroke="#f4be52" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M32 25l-6 9M32 25l6 9" stroke="#f4be52" strokeWidth="2" strokeLinecap="round" />
    <circle cx="32" cy="44" r="7" fill="#f4be52" stroke="#b98a2c" strokeWidth="1.2" />
    <path d="M28.5 44h7M32 40.5v7M29.5 41.5l5 5M34.5 41.5l-5 5" stroke="#b5462f" strokeWidth="1.1" strokeLinecap="round" />
  </svg>;
}
