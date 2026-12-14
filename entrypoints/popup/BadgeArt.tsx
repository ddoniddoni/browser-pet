import type { ReactNode } from 'react';
import type { BadgeGroup } from '../../shared/contracts/badges';

// 리본 달린 메달. 무리마다 가운데 그림과 색이 다르고, 아직 받지 못하면 회색 흙 메달로 그린다. 외부 에셋 없이 그린다.
const tones: Record<BadgeGroup, string> = {
  care: '#e58f9b', feed: '#e7a25a', play: '#6fa6d6', paw: '#c98a6b', walk: '#8fb46a', wish: '#e9c04f', trip: '#5fa59a',
  hat: '#a184c9', leaf: '#6fae5b', crown: '#e2b23d', book: '#b0795a', pouch: '#d0604f', focus: '#7f8fd0',
};
const ink = { stroke: '#4a3530', strokeWidth: 1.3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

const glyphs: Record<BadgeGroup, ReactNode> = {
  care: <path d="M24 37c-7-5-10-8-10-12a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 12z" fill="#fff6f2" {...ink} />,
  feed: <g {...ink}><path d="M14 28h20a10 8 0 0 1-20 0z" fill="#fff6f2" /><path d="M20 24c0-3 2-3 2-6M26 24c0-3 2-3 2-6" fill="none" /></g>,
  play: <g {...ink}><circle cx="24" cy="29" r="8" fill="#fff6f2" /><path d="M16.5 27c5 2 10 2 15-1M19 35c2-6 7-11 12-11" fill="none" /></g>,
  paw: <g fill="#fff6f2" {...ink}><ellipse cx="24" cy="32" rx="6" ry="5" /><circle cx="17.5" cy="25.5" r="2.4" /><circle cx="21.5" cy="21.5" r="2.4" /><circle cx="26.5" cy="21.5" r="2.4" /><circle cx="30.5" cy="25.5" r="2.4" /></g>,
  walk: <g {...ink}><path d="M15 36c4-3 4-8 9-9s6-6 9-8" fill="none" strokeDasharray="2.5 2.5" /><circle cx="15" cy="36" r="2.2" fill="#fff6f2" /><path d="M33 15v6l4-2z" fill="#fff6f2" /></g>,
  wish: <path d="M24 18l3.2 6.6 7.2 1-5.2 5 1.3 7.2L24 34.4l-6.5 3.4 1.3-7.2-5.2-5 7.2-1z" fill="#fff6f2" {...ink} />,
  trip: <g {...ink}><circle cx="24" cy="28" r="9" fill="#fff6f2" /><path d="M24 21l2.5 7-2.5 7-2.5-7z" fill="#d0604f" /></g>,
  hat: <g {...ink}><path d="M17 31c0-8 3-12 7-12s7 4 7 12z" fill="#fff6f2" /><path d="M13 31h22a11 3.5 0 0 1-22 0z" fill="#fff6f2" /></g>,
  leaf: <g {...ink}><path d="M16 36c0-10 6-17 17-17 0 11-7 17-17 17z" fill="#fff6f2" /><path d="M16 36c4-5 8-9 12-12" fill="none" /></g>,
  crown: <path d="M15 35l-1-13 6 5 4-8 4 8 6-5-1 13z" fill="#fff6f2" {...ink} />,
  book: <g {...ink}><path d="M24 22c-3-2-7-2-10-1v14c3-1 7-1 10 1 3-2 7-2 10-1V21c-3-1-7-1-10 1z" fill="#fff6f2" /><path d="M24 22v14" fill="none" /></g>,
  pouch: <g {...ink}><path d="M19 23c-4 3-6 7-5 10 1 3 5 4 10 4s9-1 10-4c1-3-1-7-5-10z" fill="#fff6f2" /><path d="M19 23l-2-4h14l-2 4z" fill="#fff6f2" /><path d="M24 28v4M22 30h4" fill="none" /></g>,
  focus: <g {...ink}><circle cx="24" cy="29" r="8.5" fill="#fff6f2" /><path d="M24 24v5l3.5 2.5M22 18h4" fill="none" /></g>,
};

export function BadgeArt({ group, earned }: { group: BadgeGroup; earned: boolean }) {
  const tone = earned ? tones[group] : '#cbbfb4';
  return <svg className="badge-art" viewBox="0 0 48 48" aria-hidden="true" data-earned={earned || undefined}>
    <path d="M17 2h6l3 12h-6zM31 2h-6l-3 12h6z" fill={earned ? '#c8463e' : '#b9aca2'} {...ink} />
    <circle cx="24" cy="28.5" r="16" fill={tone} {...ink} />
    <circle cx="24" cy="28.5" r="12.6" fill="none" stroke="#fff6f2" strokeWidth={1} strokeDasharray="1.6 2.2" opacity={.7} />
    <g opacity={earned ? 1 : .55}>{glyphs[group]}</g>
  </svg>;
}
