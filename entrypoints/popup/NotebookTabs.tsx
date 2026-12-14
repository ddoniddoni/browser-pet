import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export interface NotebookTab { id: string; label: ReactNode; panel: ReactNode }

// 수첩의 색인 탭처럼 아래 기록을 한 장씩 넘겨 본다. 숨긴 장도 그대로 두어 그리던 길이나 입력이 사라지지 않게 한다.
export function NotebookTabs({ tabs, label }: { tabs: NotebookTab[]; label: string }) {
  const [chosen, setChosen] = useState(tabs[0]?.id);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const id = useId();
  const selected = tabs.some(tab => tab.id === chosen) ? chosen : tabs[0]?.id;
  function key(event: KeyboardEvent, index: number) {
    const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const next = tabs[(target + tabs.length) % tabs.length]!;
    setChosen(next.id);
    buttons.current.get(next.id)?.focus();
  }
  return <section className="notebook-tabs">
    <div role="tablist" aria-label={label} className="notebook-index">
      {tabs.map((tab, index) => <button key={tab.id} type="button" role="tab" id={id + tab.id + '-tab'}
        ref={node => { if (node) buttons.current.set(tab.id, node); else buttons.current.delete(tab.id); }}
        aria-selected={tab.id === selected} aria-controls={id + tab.id} tabIndex={tab.id === selected ? 0 : -1}
        onClick={() => setChosen(tab.id)} onKeyDown={event => key(event, index)}>{tab.label}</button>)}
    </div>
    {tabs.map(tab => <div key={tab.id} role="tabpanel" id={id + tab.id} aria-labelledby={id + tab.id + '-tab'}
      className="notebook-page" data-page={tab.id} hidden={tab.id !== selected}>{tab.panel}</div>)}
  </section>;
}
