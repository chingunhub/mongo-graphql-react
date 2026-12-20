import { Stepper, useStepper, VizFrame, layerColor } from './Stepper';
import { InlineMd } from './InlineMd';
import { useId, useMemo } from 'react';
import { flowLayout } from './flowLayout';

export interface FlowSpec {
  title?: string;
  colWidth?: number;
  rowHeight?: number;
  nodes: { id: string; label: string; sub?: string; col: number; row: number; color?: string; w?: number }[];
  edges: { from: string; to: string; label?: string; dashed?: boolean; color?: string }[];
  /** focus: node ids and edge keys like "a>b" */
  steps?: { focus: string[]; caption: string }[];
}

export function Flow({ spec }: { spec: FlowSpec }) {
  const marker = 'flow-' + useId();
  const steps = spec.steps ?? [];
  const s = useStepper(Math.max(1, steps.length));
  const { W, H, labels, boxes, edges } = useMemo(() => flowLayout(spec), [spec]);
  const focus = steps.length ? new Set(steps[s.step]?.focus ?? []) : null;
  const dim = (key: string) => (focus && !focus.has(key) ? 0.76 : 1);

  return (
    <VizFrame title={spec.title} s={steps.length ? s : undefined}>
      <div className="exchange-small">
        {spec.nodes.map((node, i) => {
          const find = steps.findIndex((st) => st.focus.includes(node.id));
          const connections = spec.edges.filter((e) => e.from === node.id);
          return (
            <button
              key={node.id}
              type="button"
              disabled={find < 0}
              aria-current={focus?.has(node.id) ? 'step' : undefined}
              onClick={() => s.set(find)}
            >
              <small>{i + 1}</small>
              <span>
                {node.label}
                {node.sub && <code>{node.sub}</code>}
                {connections.map((e, index) => (
                  <code key={index}>
                    → {spec.nodes.find((n) => n.id === e.to)?.label} {e.label}
                  </code>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <svg
        className="flow-chart"
        viewBox={`-4 -4 ${W + 8} ${H + 8}`}
        style={{ maxHeight: 520 }}
        role="group"
        aria-label={spec.title ?? 'Flow'}
      >
        <defs>
          <marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill="context-stroke" />
          </marker>
        </defs>
        {spec.edges.map((e, i) => {
          const edge = edges[i];
          const key = `${e.from}>${e.to}`;
          const hot = focus?.has(key);
          const stroke = hot ? 'var(--forge)' : layerColor(e.color ?? 'neutral');
          const { mx, my } = edge;
          return (
            <g key={i} opacity={dim(key)} style={{ transition: 'opacity .3s' }}>
              <path
                d={edge.d}
                fill="none"
                stroke={stroke}
                strokeWidth={hot ? 2.4 : 1.5}
                strokeDasharray={e.dashed ? '6 4' : undefined}
                markerEnd={'url(#' + marker + ')'}
              />
              {e.label && (
                <g>
                  <rect
                    x={mx - edge.w / 2}
                    y={my - edge.h / 2}
                    width={edge.w}
                    height={edge.h}
                    rx={5}
                    fill="var(--bg-elev)"
                    stroke="var(--line)"
                  />
                  {edge.words.map((word, j) => (
                    <text
                      key={j}
                      x={mx}
                      y={my + 4 + 13 * (j - (edge.words.length - 1) / 2)}
                      textAnchor="middle"
                      fontSize="11"
                      fill="var(--text-dim)"
                      className="mono"
                    >
                      {word}
                    </text>
                  ))}
                </g>
              )}
            </g>
          );
        })}
        {spec.nodes.map((n, i) => {
          const b = boxes[n.id];
          const { title, sub } = labels[i];
          const start = b.y + (b.h - title.length * 16 - sub.length * 14 - (sub.length ? 4 : 0)) / 2;
          const color = layerColor(n.color);
          const hot = focus?.has(n.id);
          const target = steps.findIndex((step) => step.focus.includes(n.id));
          return (
            <g
              key={n.id}
              opacity={dim(n.id)}
              style={{ transition: 'opacity .3s' }}
              {...(target < 0
                ? {}
                : {
                    role: 'button',
                    tabIndex: 0,
                    'aria-label': n.label,
                    onClick: () => s.set(target),
                    onKeyDown: (event: React.KeyboardEvent) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        s.set(target);
                      }
                    },
                  })}
            >
              <rect
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                rx={10}
                fill={`color-mix(in srgb, ${color} ${hot ? 22 : 11}%, var(--bg-elev))`}
                stroke={hot ? 'var(--forge)' : color}
                strokeWidth={hot ? 2.2 : 1.2}
              />
              {title.map((line, j) => (
                <text
                  key={'t' + j}
                  x={b.x + b.w / 2}
                  y={start + 13 + j * 16}
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="600"
                  fill="var(--text)"
                >
                  {line}
                </text>
              ))}
              {sub.map((line, j) => (
                <text
                  key={'s' + j}
                  x={b.x + b.w / 2}
                  y={start + title.length * 16 + 15 + j * 14}
                  textAnchor="middle"
                  fontSize="11"
                  fill="var(--text-dim)"
                  className="mono"
                >
                  {line}
                </text>
              ))}
            </g>
          );
        })}
      </svg>
      {steps.length > 0 && <Stepper s={s} caption={<InlineMd text={steps[s.step].caption} />} />}
    </VizFrame>
  );
}
