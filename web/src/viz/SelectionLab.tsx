import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { say } from '../components/Workbench';
import { VizFrame } from './Stepper';
import { runSelection } from './selection';
import { Finding, Switches } from './ExperimentParts';

export default function SelectionLab() {
  const [count, show] = useState('2');
  const [people, ask] = useState(true);
  const [fail, breakName] = useState(false);
  const [active, inspect] = useState('project.issues.0.assignee');
  const run = useMemo(() => runSelection(Number(count), people, fail), [count, people, fail]);
  const item = run.calls.find((c) => c.path === active) ?? run.calls.at(-1)!;
  return (
    <VizFrame title={say('Follow a field · live GraphQL', 'Талбарыг дагая · GraphQL')}>
      <div className="experiment selection-lab">
        <div className="xp-options">
          <Switches
            label="Issue limit"
            options={['1', '2', '3'].map((n) => [n, 'limit ' + n] as const)}
            value={count}
            onChange={show}
          />
          <label>
            <input type="checkbox" checked={people} onChange={(e) => ask(e.target.checked)} /> assignee
          </label>
          <label>
            <input type="checkbox" checked={fail} onChange={(e) => breakName(e.target.checked)} />{' '}
            {say('Fail first name lookup', 'Эхний нэрийг авахад алдаа гаргах')}
          </label>
        </div>
        <div className="query-sample">{run.source}</div>
        <div className="graph-inspect">
          <div>
            <span className="xp-kicker">
              {say('Field calls', 'Дуудлага')} · {run.calls.length}
            </span>
            {run.calls.map((call, i) => (
              <button
                key={call.path}
                type="button"
                title={call.path}
                aria-pressed={call.path === item.path}
                onClick={() => inspect(call.path)}
                style={{ paddingInlineStart: 6 + (call.path.split('.').length - 1) * 10 }}
              >
                <small>{i + 1}</small>
                {call.name}
                <span className={call.result === 'error' ? 'removed' : ''}>{call.result}</span>
              </button>
            ))}
          </div>
          <div className="graph-result">
            <span className="xp-kicker">data</span>
            <pre>{JSON.stringify(run.data, null, 2)}</pre>
            {run.errors.map((path) => (
              <div key={path} className="removed">
                errors[0].path · {path}
              </div>
            ))}
          </div>
        </div>
        <div className="xp-path">
          <b>{item.path}</b>
          <ArrowRight />
          {item.result}
        </div>
        <Finding tone={run.errors.length ? 'bad' : 'hint'}>
          {run.errors.length
            ? say(
                'A required name failed. The error rose to the first nullable parent, assignee. The issue survived.',
                'Заавал байх name талбар дээр алдаа гарлаа. Эхний null байж болох эцэг талбар болох assignee дээр зогсоно. Issue хэвээр.',
              )
            : !people
              ? say(
                  'No assignee field was selected. Even a broken directory can’t affect this response.',
                  'assignee сонгоогүй тул нэр олголт эвдэрсэн ч хариунд нөлөөгүй.',
                )
              : Number(count) > 1
                ? say(
                    'The second assignee is null. Find the field that GraphQL never called for that issue.',
                    'Хоёр дахь assignee null байна. Энэ issue дээр GraphQL аль талбарыг дуудаагүйг олоорой.',
                  )
                : say(
                    'Select a field to see its path in the response. Add a second issue and count the extra calls.',
                    'Талбар сонгоод хариун дахь замыг хар. Хоёр дахь issue-г нэмж дуудлагуудыг тоолоорой.',
                  )}
        </Finding>
      </div>
    </VizFrame>
  );
}
