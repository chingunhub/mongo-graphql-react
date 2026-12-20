import { useState } from 'react';
import { ArrowRight, Check, Columns3 } from 'lucide-react';
import type { BoardPicture } from '../../../shared/trace';
import { boardColumns } from '../boardPicture';
import { say } from './Workbench';

export function FirstBoard({ picture }: { picture: BoardPicture }) {
  const [target, choose] = useState(!picture.result);
  const [key, focus] = useState(0);
  const { result, input } = picture;
  const { groups, keys, first, ok } = boardColumns(picture);
  const order = keys ? null : result?.order;
  const note = !result
    ? say(
        'This is the target. Return a board from toBoard and run again to see your version.',
        'Энэ бол зорилго. toBoard дотроос самбараа буцаагаад дахин ажиллуулж өөрийнхөө үр дүнг хар.',
      )
    : result.changed
      ? say(
          'The original list changed during the call. Check which array your sort operates on.',
          'Дуудлагын явцад анхны жагсаалт өөрчлөгдсөн байна. Sort аль массив дээр ажилласныг шалгаарай.',
        )
      : !keys
        ? say('Check your column names and their order. Your keys', 'Баганын нэр, дарааллыг шалгаарай. Таны key') +
          ' · ' +
          (order?.join(' → ') || '—')
        : first
          ? first.name +
            ' · ' +
            (first.actual === undefined
              ? say('This column needs an array.', 'Энэ баганад массив хэрэгтэй.')
              : say('Expected card numbers ', 'Картын зөв дараалал ') + (first.target.join(', ') || '[]'))
          : say(
              'The visible cards and columns match. Submit to check other inputs.',
              'Энэ жишээний карт, баганууд таарлаа. Submit дарж өөр оролтуудыг шалга.',
            );
  return (
    <div className="first-board">
      <div className="board-choices">
        <Columns3 size={15} />
        <strong>{say('Your playground', 'Туршилтын самбар')}</strong>
        <button aria-pressed={target} onClick={() => choose(true)}>
          {say('Target', 'Зорилго')}
        </button>
        <button aria-pressed={!target} disabled={!result} onClick={() => choose(false)}>
          {say('Your result', 'Таны үр дүн')}
        </button>
      </div>
      <div className="board-in">
        <span>{say('Input', 'Оролт')}</span>
        <ArrowRight size={13} />
        {input.map((c) => (
          <button
            key={c.key}
            aria-pressed={key === c.key}
            onClick={() => focus(c.key === key ? 0 : c.key)}
            title={c.title + ' · ' + c.status + ' · ' + c.priority}
          >
            {c.key}
          </button>
        ))}
      </div>
      <div className="board-groups">
        {groups.map((g) => {
          const rows = target ? g.target : g.actual;
          return (
            <div key={g.name} className={!target && !g.hit ? 'off' : ''}>
              <span>
                {g.name} <b>{rows?.length ?? '–'}</b>
              </span>
              {rows?.length ? (
                rows.map((n, i) => {
                  const c = input[n - 1];
                  return c ? (
                    <button
                      type="button"
                      key={i}
                      className={'card-rank ' + c.priority}
                      aria-pressed={key === c.key}
                      onClick={() => focus(c.key === key ? 0 : c.key)}
                    >
                      <span>
                        <b>{n}</b>
                        {c.title}
                      </span>
                      <small>{c.priority}</small>
                    </button>
                  ) : (
                    <em key={i}>{say('Unknown card', 'Танихгүй карт')}</em>
                  );
                })
              ) : (
                <em>{rows ? '[ ]' : say('Missing array', 'Массив алга')}</em>
              )}
            </div>
          );
        })}
      </div>
      <div className={'board-msg' + (ok ? ' added' : '')}>
        {ok && <Check size={14} />}
        {note}
      </div>
    </div>
  );
}
