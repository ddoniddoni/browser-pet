import { useState } from 'react';
import { t } from '../../shared/i18n';
import type { PetState } from '../../shared/contracts/state';
import { closetOf, drawnHat, hatIds, hats, rarityLabels, sparesPerTicket, wornHat, type HatId } from '../../shared/contracts/hats';
import { isPetSpeciesId } from '../../features/pet/definitions/species';
import { sendHat } from '../../shared/messaging/state';
import { PetMiniature } from '../../components/PetMiniature';
import { HatArt } from './HatArt';
import './hats.css';

interface Reveal { hat: HatId; fresh: boolean; refunded: boolean; at: number }

// 수첩의 모자 탭. 뽑기권으로 모자를 뽑고, 모은 모자를 지금 친구에게 씌운다.
export function HatPanel({ base, friend }: { base: PetState; friend: PetState }) {
  const [busy, setBusy] = useState(false);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [error, setError] = useState('');
  const closet = closetOf(base);
  const speciesId = friend.pet.speciesId, signature = isPetSpeciesId(speciesId);
  const worn = wornHat(base, speciesId);
  const found = hatIds.filter(id => closet.owned[id]).length;
  const still = base.settings.reduceMotion === 'always';

  async function draw() {
    if (busy) return;
    setBusy(true); setError(''); setReveal(null);
    try {
      const saved = await sendHat(base, { action: 'draw' });
      const after = closetOf(saved), hat = drawnHat(closet, after);
      if (hat) setReveal({ hat, fresh: !closet.owned[hat],
        refunded: !!closet.owned[hat] && closet.spares === sparesPerTicket - 1, at: saved.revision });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('careError'));
    } finally { setBusy(false); }
  }

  async function wear(hat: HatId | null) {
    if (busy || !isPetSpeciesId(speciesId)) return;
    setBusy(true); setError('');
    try { await sendHat(base, { action: 'wear', speciesId, hat }); }
    catch (reason) { setError(reason instanceof Error ? reason.message : t('careError')); }
    finally { setBusy(false); }
  }

  return <section className="hat-panel" aria-labelledby="hat-title" data-still={still || undefined}>
    <h2 id="hat-title">{t('hatTitle')}</h2>
    <div className="hat-stage">
      {signature && <div className="hat-mirror" aria-hidden="true">
        <PetMiniature speciesId={speciesId} name={friend.pet.name} scarf={friend.settings.scarf}
          outfit={friend.settings.outfit} hat={worn} still={still} />
      </div>}
      <div className="hat-counter">
        <p className="hat-tickets"><span className="hat-ticket" aria-hidden="true" />{t('hatTickets', closet.tickets)}</p>
        <button type="button" className="primary" disabled={busy || closet.tickets < 1} onClick={() => void draw()}>
          {busy ? t('hatDrawing') : t('hatDraw')}</button>
        {signature && <p className="hat-note">{worn ? t('hatWorn', t(hats[worn].label)) : t('hatBare')}</p>}
      </div>
    </div>
    <div role="status">{reveal && <div className="hat-reveal" key={reveal.at} data-rarity={hats[reveal.hat].rarity}>
      <div className="hat-reveal-art"><HatArt hat={reveal.hat} /></div>
      <div>
        <p className="hat-reveal-title">{t(reveal.fresh ? 'hatNew' : 'hatAgain', t(hats[reveal.hat].label))}</p>
        <p className="hat-rarity">{t(rarityLabels[hats[reveal.hat].rarity])}</p>
        {reveal.refunded && <p className="hat-note">{t('hatRefund')}</p>}
        {signature && worn !== reveal.hat && <button type="button" className="secondary" disabled={busy}
          onClick={() => void wear(reveal.hat)}>{t('hatPutOn', friend.pet.name)}</button>}
      </div>
    </div>}</div>
    {error && <p role="alert">{error}</p>}
    <p className="hat-note">{t('hatHint')}</p>
    {closet.spares > 0 && <p className="hat-note">{t('hatSpares', closet.spares)}</p>}
    <section className="hat-closet" aria-labelledby="hat-closet-title">
      <h3 id="hat-closet-title">{t('hatCollection', `${found}/${hatIds.length}`)}</h3>
      <p className="hat-note">{signature ? t('hatWearHint', friend.pet.name) : t('hatOnlySignature')}</p>
      <ul>{hatIds.map(id => {
        const count = closet.owned[id] ?? 0, label = t(hats[id].label), rarity = hats[id].rarity;
        if (!count) return <li key={id} data-rarity={rarity} aria-label={t(rarity === 'seasonal' ? 'hatSeasonalUnknown' : 'hatUnknown')}>
          <span className="hat-slot" aria-hidden="true">?</span>
        </li>;
        const content = <><HatArt hat={id} /><span>{label}</span>{count > 1 && <small>×{count}</small>}</>;
        return <li key={id} data-rarity={rarity} data-found>
          {signature ? <button type="button" className="hat-slot" aria-pressed={worn === id} disabled={busy}
            title={t(rarityLabels[rarity])} onClick={() => void wear(worn === id ? null : id)}>{content}</button>
            : <span className="hat-slot" title={t(rarityLabels[rarity])}>{content}</span>}
        </li>;
      })}</ul>
    </section>
  </section>;
}
