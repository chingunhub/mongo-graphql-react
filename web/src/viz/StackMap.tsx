import { useState } from 'react';
import { ArrowDown, ArrowUp, Blocks, Braces, Database, FileJson, Globe, Layers, Monitor, Server } from 'lucide-react';
import { say } from '../components/Workbench';
import { Stepper, useStepper, VizFrame } from './Stepper';
import { InlineMd } from './InlineMd';
import { CodeBlock } from '../components/CodeBlock';
import { t, type StringKey } from '../i18n';

const LAYERS = [
  { id: 'comp', label: 'React component', sub: 'useQuery(GET_PROJECT)', color: 'var(--react)', part: 'Part III' },
  { id: 'client', label: 'Apollo Client', sub: 'InMemoryCache · links', color: 'var(--react)', part: 'Part III' },
  { id: 'http', label: 'HTTP', sub: 'POST /graphql', color: 'var(--text-faint)', part: '' },
  { id: 'server', label: 'Apollo Server', sub: 'parse → validate → execute', color: 'var(--gql)', part: 'Part II' },
  { id: 'resolvers', label: 'Resolvers', sub: '(parent, args, context)', color: 'var(--gql)', part: 'Part II' },
  {
    id: 'models',
    label: 'Mongoose models',
    sub: 'schemas · validation · hooks',
    color: 'var(--mongo)',
    part: 'Part I',
  },
  { id: 'db', label: 'MongoDB', sub: 'stack.bson', color: 'var(--mongo)', part: 'Part I' },
];

const STEPS: { at: string; dir: 'down' | 'up'; caption: StringKey; payload?: string; lang?: string }[] = [
  {
    at: 'comp',
    dir: 'down',
    caption: 'stack.1',
    payload: `const { data, loading } = useQuery(GET_PROJECT, {\n  variables: { key: "TF" },\n});`,
    lang: 'tsx',
  },
  {
    at: 'client',
    dir: 'down',
    caption: 'stack.2',
  },
  {
    at: 'http',
    dir: 'down',
    caption: 'stack.3',
    payload: `{\n  "query": "query GetProject($key: String!) { project(key: $key) { id name issues { title status } } }",\n  "variables": { "key": "TF" }\n}`,
  },
  {
    at: 'server',
    dir: 'down',
    caption: 'stack.4',
  },
  {
    at: 'resolvers',
    dir: 'down',
    caption: 'stack.5',
    payload: `Query: {\n  project: (_parent, { key }, ctx) =>\n    Project.findOne({ key }),\n}`,
    lang: 'ts',
  },
  {
    at: 'models',
    dir: 'down',
    caption: 'stack.6',
  },
  {
    at: 'db',
    dir: 'down',
    caption: 'stack.7',
    payload: `db.projects.findOne({ key: "TF" })`,
    lang: 'js',
  },
  {
    at: 'models',
    dir: 'up',
    caption: 'stack.8',
  },
  {
    at: 'resolvers',
    dir: 'up',
    caption: 'stack.9',
  },
  {
    at: 'server',
    dir: 'up',
    caption: 'stack.10',
    payload: `{\n  "data": {\n    "project": {\n      "id": "66f…a1",\n      "name": "Taskforge",\n      "issues": [{ "title": "Set up CI", "status": "DONE" }]\n    }\n  }\n}`,
  },
  {
    at: 'client',
    dir: 'up',
    caption: 'stack.11',
  },
  {
    at: 'comp',
    dir: 'up',
    caption: 'stack.12',
  },
];

const icons = [Monitor, Layers, Globe, Server, Braces, Blocks, Database];
export function StackMap() {
  const [cached, setCached] = useState(false);
  const plan = cached
    ? [
        STEPS[0],
        {
          ...STEPS[1],
          copy: say(
            'Apollo finds every requested field in the cache. With cache-first it can skip the network.',
            'Apollo кэшээс хүссэн бүх талбарыг оллоо. cache-first үед сүлжээг алгасана.',
          ),
        },
        {
          ...STEPS[11],
          copy: say(
            'React can render the project immediately. No resolver or database ran for this read.',
            'React төслийг шууд харуулна. Энэ удаагийн уншилтад resolver болон өгөгдлийн сан ажиллаагүй.',
          ),
        },
      ]
    : STEPS;
  const s = useStepper(plan.length);
  const cur = plan[s.step] ?? plan[0];
  const idx = LAYERS.findIndex((l) => l.id === cur.at);
  const layer = LAYERS[idx];
  return (
    <VizFrame title={t('stack.title')} s={s}>
      <div className="stack-actions">
        <div className="cache-switch">
          <span>cache-first</span>
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={cached === value}
              onClick={() => {
                s.set(0);
                setCached(value);
              }}
            >
              {value ? say('Warm cache', 'Кэштэй') : say('Empty cache', 'Хоосон кэш')}
            </button>
          ))}
        </div>
        <Stepper s={s} caption={null} />
      </div>
      <div className="stack-travel">
        <div className="stack-stops">
          <div className="travel-rail">
            <span className={cur.dir} style={{ top: ((idx + 0.5) / LAYERS.length) * 100 + '%' }}>
              {cur.dir === 'down' ? <ArrowDown size={14} /> : <ArrowUp size={14} />}
            </span>
          </div>
          {LAYERS.map((l, i) => {
            const Icon = icons[i];
            const positions = plan.map((p, k) => (p.at === l.id ? k : -1)).filter((k) => k >= 0);
            const next = positions.find((k) => k > s.step) ?? positions[0];
            return (
              <button
                type="button"
                key={l.id}
                className="stack-stop"
                aria-current={i === idx ? 'step' : undefined}
                style={{ '--layer': l.color } as React.CSSProperties}
                disabled={next === undefined}
                onClick={() => s.set(next)}
              >
                <Icon size={18} />
                {l.label}
                <small>{l.part}</small>
              </button>
            );
          })}
        </div>
        <div className="stack-inspector">
          <div className="stack-status">
            <FileJson size={16} />
            {cur.dir === 'down' ? say('Request', 'Хүсэлт') : say('Response', 'Хариу')}
          </div>
          <h3>{layer.label}</h3>
          <code>{layer.sub === 'stack.bson' ? t('stack.bson') : layer.sub}</code>
          <div className="step-explanation">
            <InlineMd text={'copy' in cur ? String(cur.copy) : t(cur.caption)} />
          </div>
          {cur.payload && <CodeBlock code={cur.payload} lang={cur.lang ?? 'json'} showLang={false} />}
        </div>
      </div>
    </VizFrame>
  );
}
