import type { KeyboardEvent, ReactElement, ReactNode } from 'react';

export type GroundTab = { id: string; label: string; panel: ReactNode };

export function GroundTabs(props: {
  tabs: GroundTab[];
  active: string;
  onChange: (id: string) => void;
  label: string;
}): ReactElement {
  const selected = props.tabs.some((tab) => tab.id === props.active) ? props.active : props.tabs[0]?.id;
  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    if (!props.tabs.length) return;
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    const next = (index + direction + props.tabs.length) % props.tabs.length;
    const tab = props.tabs[next];
    props.onChange(tab.id);
    document.getElementById(`ground-tab-${tab.id}`)?.focus();
  };
  const activeTab = props.tabs.find((tab) => tab.id === selected);
  return (
    <div className="ground-tabs">
      <div role="tablist" aria-label={props.label}>
        {props.tabs.map((tab, index) => (
          <button
            key={tab.id}
            id={`ground-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={tab.id === selected}
            aria-controls="ground-tab-panel"
            style={{ minHeight: 44 }}
            onClick={() => props.onChange(tab.id)}
            onKeyDown={(event) => move(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div id="ground-tab-panel" role="tabpanel" aria-labelledby={activeTab ? `ground-tab-${activeTab.id}` : undefined}>
        {activeTab?.panel}
      </div>
    </div>
  );
}
