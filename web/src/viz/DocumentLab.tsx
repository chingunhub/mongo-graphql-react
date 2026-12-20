import { useState } from 'react';
import { Check, Minus, X } from 'lucide-react';
import { say } from '../components/Workbench';
import { VizFrame } from './Stepper';
import { bookWrite, type BookOperation } from './experimentModels';
import { Finding, Switches } from './ExperimentParts';

export function DocumentLab({ spec }: { spec: { hooks?: boolean } }) {
  const hooks = spec.hooks;
  const [op, run] = useState<BookOperation>('save');
  const [title, rename] = useState('  Small Worlds  ');
  const [raw, edit] = useState(hooks ? '12' : '0');
  const [strict, validate] = useState(false);
  const test = bookWrite(op, title, raw, strict, hooks);
  const steps: [string, string, 'ok' | 'stop' | 'skip'][] = [
    ['1 · Cast', test.castFailed ? 'CastError' : String(test.pages), test.castFailed ? 'stop' : 'ok'],
    [
      '2 · Validate',
      !test.validates ? '—' : test.errors.length ? test.errors.join(' · ') : 'OK',
      !test.validates ? 'skip' : test.errors.length ? 'stop' : 'ok',
    ],
  ];
  if (hooks) steps.push(["3 · pre('save')", test.slug ?? '—', test.slug ? 'ok' : 'skip']);
  steps.push([
    steps.length + 1 + ' · MongoDB',
    test.written ? say('Written', 'Бичигдсэн') : '—',
    test.written ? 'ok' : 'skip',
  ]);
  return (
    <VizFrame title={say('One book, three ways to write', 'Нэг номыг гурван аргаар бичье')}>
      <div className="experiment doc-lab">
        <p className="xp-task">
          {say(
            'The title is trimmed and required. Pages must be a number ≥ 1.',
            'Гарчиг заавал байх ба захын зайг арилгана. Хуудасны тоо 1-ээс багагүй байна.',
          )}{' '}
          {hooks
            ? say(
                'Only a pre-save hook computes the slug. Try insertMany.',
                'Зөвхөн pre-save hook slug үүсгэдэг. insertMany туршаарай.',
              )
            : say(
                'Try zero, then the word “ten”. Which step stops you?',
                'Эхлээд 0 дараа нь “ten” гэж оруул. Аль алхамд зогсох вэ?',
              )}
        </p>
        <div className="doc-form">
          <label>
            title
            <input aria-label="Book title" value={title} maxLength={36} onChange={(e) => rename(e.target.value)} />
          </label>
          <label>
            pages
            <input value={raw} aria-label="Page count" maxLength={8} onChange={(e) => edit(e.target.value)} />
          </label>
        </div>
        <div className="xp-options">
          <Switches
            label="Method"
            options={[
              ['save', 'save()'],
              ['insertMany', 'insertMany()'],
              ['updateOne', 'updateOne()'],
            ]}
            value={op}
            onChange={run}
          />
          {op === 'updateOne' && (
            <label>
              <input type="checkbox" checked={strict} onChange={(e) => validate(e.target.checked)} /> runValidators
            </label>
          )}
        </div>
        <div className="doc-track">
          {steps.map(([name, value, style], i) => (
            <div className={style} key={i}>
              <small>{name}</small>
              {style === 'ok' ? <Check /> : style === 'stop' ? <X /> : <Minus />}
              <b>{value}</b>
            </div>
          ))}
        </div>
        <div className="query-sample">
          {test.written
            ? JSON.stringify(test.written, (_, v) =>
                typeof v === 'number' && !Number.isFinite(v) ? { $numberDouble: String(v) } : v,
              )
            : say('No write', 'Бичсэнгүй')}
        </div>
        <Finding tone={!test.written ? 'bad' : !test.validates || (hooks && !test.slug) ? 'hint' : 'good'}>
          {test.castFailed
            ? say(
                'A cast failed. Enabling validators cannot turn this text into a number.',
                'Төрөл хувиргаж чадсангүй. Валидатор асаагаад ч энэ утга тоо болохгүй.',
              )
            : !test.written
              ? say(
                  'A schema rule stopped the write. Try the same values in updateOne with runValidators off.',
                  'Схемийн дүрэм бичилтийг зогсоолоо. Ижил утгыг runValidators-гүй updateOne дээр үзээрэй.',
                )
              : !test.validates
                ? say(
                    'The update still casts both fields. The schema rules are off, even if pages is zero.',
                    'Update хоёр талбарыг хувиргана. Хуудас 0 байсан ч схемийн шалгалт унтраалттай.',
                  )
                : hooks && !test.slug
                  ? say(
                      'Validation ran, but the document save hook never ran. Check the fields sent to MongoDB.',
                      'Шалгалт хийгдсэн ч save hook дуудагдаагүй. MongoDB рүү явсан талбаруудыг хар.',
                    )
                  : say(
                      'All checks passed. Compare the original title and the type of pages with the write.',
                      'Бүх шалгалт давлаа. Гарчиг болон pages-ийн төрлийг бичсэн утгатай нь харьцуул.',
                    )}
        </Finding>
      </div>
    </VizFrame>
  );
}
