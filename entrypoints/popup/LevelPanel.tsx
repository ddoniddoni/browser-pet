import { useId } from 'react';
import { levelProgress, rewardsFor, type Reward } from '../../shared/contracts/levels';
import { t } from '../../shared/i18n';

// 돌봄 기록 아래에서 지금 레벨, 다음 보상까지 남은 경험치, 레벨별 보상을 보여 준다.
export function LevelPanel({ xp, speciesId }: { xp: number; speciesId: string }) {
  const id = useId();
  const { level, progress, left } = levelProgress(xp);
  const rewards = rewardsFor(speciesId);
  const next = rewards.find(reward => reward.level > level);
  return <div className="care-level">
    <div className="level-row">
      <span className="level-badge">{t('rewardLevel', level)}</span>
      <meter id={id} min={0} max={1} value={progress} aria-label={t('levelProgressLabel')} />
    </div>
    <p className="level-next">{next && left !== undefined
      ? <><b>{t('levelNext', t(next.label))}</b> {t('levelXpLeft', left)}</>
      : t('levelMax')}</p>
    <details className="reward-ladder">
      <summary>{t('rewardLadder')}</summary>
      <ol>{rewards.map(reward => <RewardItem key={reward.id} reward={reward} open={reward.level <= level} />)}</ol>
    </details>
  </div>;
}

function RewardItem({ reward, open }: { reward: Reward; open: boolean }) {
  return <li data-open={open || undefined}>
    <span className="reward-level">{t('rewardLevel', reward.level)}</span>
    <span className="reward-name">{t(reward.label)}</span>
    <span className="reward-state">{t(open ? 'rewardOpen' : 'rewardClosed')}</span>
  </li>;
}
