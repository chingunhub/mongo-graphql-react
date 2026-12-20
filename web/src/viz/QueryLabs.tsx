import { useState } from 'react';
import { Check, CircleAlert, Minus } from 'lucide-react';
import { books, matches, readNext, type Method, type Change, type Reviewer } from './querySamples';
import { Switches, Finding } from './ExperimentParts';
import { say } from '../components/Workbench';
import { VizFrame } from './Stepper';

export function ElementLab() {
  const [reviewer, setReviewer] = useState<Reviewer>('sam');
  const [rating, setRating] = useState('5');
  const [mode, choose] = useState<'split' | 'together'>('split');
  const paired = mode === 'together';
  const results = books.map((b) => matches(b, reviewer, Number(rating), paired));
  const extra = results.findIndex((r) => r.found && !r.pair);
  const solution = books.find((_, i) => results[i].pair);
  return (
    <VizFrame title={say('Whose rating matched?', 'Хэний үнэлгээ таарсан бэ?')}>
      <div className="experiment element-lab">
        <div className="query-tools">
          <Switches<Reviewer>
            label={say('Reviewer', 'Уншигч')}
            value={reviewer}
            onChange={setReviewer}
            options={[
              ['sam', 'Sam'],
              ['mia', 'Mia'],
            ]}
          />
          <Switches
            label={say('Rating', 'Оноо')}
            value={rating}
            onChange={setRating}
            options={['1', '3', '5'].map((n) => [n, n + ' / 5'] as const)}
          />
          <Switches<'split' | 'together'>
            label={say('Filter', 'Шүүлтүүр')}
            value={mode}
            onChange={choose}
            options={[
              ['split', say('Dot paths', 'Тусдаа нөхцөл')],
              ['together', '$elemMatch'],
            ]}
          />
        </div>
        <code className="query-line">
          {paired
            ? 'Book.find({ reviews: { $elemMatch: { by: "' + reviewer + '", rating: ' + rating + ' } } })'
            : 'Book.find({ "reviews.by": "' + reviewer + '", "reviews.rating": ' + rating + ' })'}
        </code>
        <div className="review-books">
          {books.map((book, i) => {
            const { found, pair } = results[i];
            const Icon = found ? (pair ? Check : CircleAlert) : Minus;
            return (
              <div key={book.title} className={'review-book ' + (found ? (pair ? 'matched' : 'split') : '')}>
                <strong>{book.title}</strong>
                {book.reviews.map((r) => (
                  <div
                    key={r.by}
                    className={'review-row' + (r.by === reviewer && r.rating === Number(rating) ? ' paired' : '')}
                  >
                    <span className={r.by === reviewer ? 'hit' : ''}>{r.by}</span>
                    <span className={r.rating === Number(rating) ? 'hit' : ''}>
                      <span className="score-bars" aria-hidden="true">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <i key={n} className={n <= r.rating ? 'on' : ''} />
                        ))}
                      </span>
                      {r.rating}
                    </span>
                  </div>
                ))}
                <span>
                  <Icon size={14} />
                  {found
                    ? pair
                      ? say('Same review', 'Нэг үнэлгээ')
                      : say('Two different reviews', 'Хоёр өөр үнэлгээ')
                    : say('Excluded', 'Ороогүй')}
                </span>
              </div>
            );
          })}
        </div>
        <Finding tone={extra >= 0 ? 'bad' : 'good'}>
          {extra >= 0
            ? say(
                books[extra].title +
                  ' slipped in. One row matches the reviewer and another matches the score. Try $elemMatch.',
                books[extra].title +
                  ' буруу оржээ. Нэр нь нэг мөрөнд, оноо нь өөр мөрөнд таарч байна. $elemMatch сонгоорой.',
              )
            : say(
                'Only ' +
                  solution?.title +
                  ' has both values in one review. Switch reviewers and watch the matching row move.',
                'Зөвхөн ' + solution?.title + ' номын нэг үнэлгээнд хоёр утга таарлаа. Уншигчийг сольж үзээрэй.',
              )}
        </Finding>
      </div>
    </VizFrame>
  );
}

export function CursorLab() {
  const [change, alter] = useState<Change>('insert');
  const [method, pick] = useState<Method>('offset');
  const { first, rows, after, next, again, lost } = readNext(change, method);
  const keys = (list: typeof rows) => list.map((t) => t._id).join(' ');
  const final = next.at(-1)!;
  const issue = again || lost;
  return (
    <VizFrame title={say('What comes after TF-7?', 'TF-7-ийн дараа юу ирэх вэ?')}>
      <div className="experiment cursor-lab">
        <div className="page-ribbon">
          <b>{say('Already read', 'Үзсэн')}</b>
          {first.map((t) => (
            <span key={t._id}>{'TF-' + t._id}</span>
          ))}
          <small>
            {say('Last key', 'Сүүлийн түлхүүр')} · 09:{after.minute} / {after._id}
          </small>
        </div>
        <div className="query-tools">
          <Switches<Change>
            label={say('Between requests', 'Хоёр хүсэлтийн хооронд')}
            value={change}
            onChange={alter}
            options={[
              ['unchanged', say('No change', 'Хэвээр')],
              ['insert', say('Add TF-10', 'TF-10 нэмэх')],
              ['delete', say('Delete TF-8', 'TF-8 устгах')],
            ]}
          />
          <Switches<Method>
            label={say('Page rule', 'Хуудасны нөхцөл')}
            value={method}
            onChange={pick}
            options={[
              ['offset', 'skip(3)'],
              ['time', 'createdAt'],
              ['pair', 'createdAt + _id'],
            ]}
          />
        </div>
        <div className="page-window" aria-label={say('Current sort order', 'Одоогийн дараалал')}>
          {rows.map((t, i) => (
            <div
              key={t._id}
              className={t === issue ? 'fault' : next.includes(t) ? 'inside' : first.includes(t) ? 'read' : ''}
              style={{ left: i * 12.5 + '%' }}
            >
              <small>{i + 1}</small>
              <strong>{t._id}</strong>
              <span>09:{t.minute}</span>
              <b>
                {t === lost
                  ? say('Skip', 'Алгассан')
                  : t === again
                    ? say('Again', 'Давтав')
                    : next.includes(t)
                      ? 'P2'
                      : first.includes(t)
                        ? 'P1'
                        : t._id === 10
                          ? say('New', 'Шинэ')
                          : ''}
              </b>
            </div>
          ))}
        </div>
        <code className="query-line">
          {method === 'offset'
            ? '.skip(3).limit(3)'
            : method === 'time'
              ? 'createdAt < 09:31'
              : 'createdAt < 09:31  OR  (createdAt = 09:31 AND _id < 7)'}
        </code>
        <div className="page-ribbon results" data-rows={keys(next)}>
          <b>{say('Page two', 'Хоёр дахь хуудас')}</b>
          {next.map((t) => (
            <span key={t._id} className={t === again ? 'again' : ''}>
              {'TF-' + t._id}
            </span>
          ))}
          <small>
            {say('Last key', 'Сүүлийн түлхүүр')} · 09:{final.minute} / {final._id}
          </small>
        </div>
        <Finding tone={issue ? 'bad' : method === 'pair' ? 'good' : 'hint'}>
          {again
            ? say(
                'TF-7 appears twice. The insertion shifted it one place to the right. Which sort keys mark where you stopped?',
                'TF-7 хоёр удаа харагдаж байна. Шинэ мөр нэмэхэд байр нь нэгээр хойшилсон. Хаана зогссоноо ямар түлхүүрээр тэмдэглэх вэ?',
              )
            : lost
              ? method === 'time'
                ? say(
                    'TF-6 vanished. It has the same time as TF-7. Include the smaller ID in the tie.',
                    'TF-6 алга боллоо. Цаг нь TF-7-той ижил. Цаг тэнцвэл бага ID-тайг нь оруулаарай.',
                  )
                : say(
                    'TF-6 moved up to third. Skipping three skips an unread issue.',
                    'TF-6 гуравдугаарт шилжлээ. Гурвыг алгасвал уншаагүй мөр үлдэнэ.',
                  )
              : method === 'pair'
                ? say(
                    'TF-6 follows TF-7 even with the same time. Now add or delete an issue above the cursor.',
                    'Цаг адил байсан ч TF-6 нь TF-7-ийн дараа орно. Одоо эхэнд нь мөр нэмж эсвэл хасаж үзээрэй.',
                  )
                : say(
                    'The offset works while the rows stay still. Try a change between requests.',
                    'Мөр хэвээр байвал offset ажиллана. Хүсэлтүүдийн хооронд өөрчлөлт хийгээрэй.',
                  )}
        </Finding>
      </div>
    </VizFrame>
  );
}
