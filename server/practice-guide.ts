import { exampleBlocks, type PracticeExample } from '../shared/examples.js';
import type { Item } from './content.js';

/** Use the actual lesson fence so the exercise example never becomes a second
 * implementation. Numbers refer to an existing needs entry in the brief. */
export const guideIndex: Record<string, [lesson: string | number, scene: string, question: string, mn?: string]> = {
  'm00/d1-warmup': [
    0,
    'stack-map',
    'Trace an issue back to the board. What should a column with no issues look like?',
    'Нэг ажлыг самбар хүртэл дагаарай. Ажилгүй багана ямар харагдах ёстой вэ?',
  ],
  'm01/d1-recipe-model': [
    0,
    'flow',
    'Where do the rules for every recipe belong? Which object holds a single set of ingredients?',
    'Бүх жорын дүрэм хаана байх вэ? Нэг жорын орц аль объектод байх вэ?',
  ],
  'm01/f1-user-model': [
    0,
    'sequence:2',
    'At which step could a second request find this user in the database?',
    'Яг аль алхмаас өөр хүсэлт энэ хэрэглэгчийг өгөгдлийн сангаас олох вэ?',
  ],
  'm02/d1-event-tickets': [
    0,
    'document-lab',
    'Try zero and then a word. Which failure would you want on an invalid room capacity?',
    'Тэг, дараа нь үг оруулаарай. Танхимын багтаамж буруу бол ямар алдаа гарах вэ?',
  ],
  'm02/d2-playlist': [
    0,
    'tree',
    'Which part of an error path distinguishes the second track from the first?',
    'Алдааны замын аль хэсэг хоёр дахь дууг эхнийхээс ялгах вэ?',
  ],
  'm02/f2-projects-issues': [
    0,
    'sequence',
    'Two requests arrive together. At what point can one of them be rejected for a duplicate key?',
    'Хоёр хүсэлт зэрэг ирлээ. Түлхүүр давхардсаныг аль алхамд илрүүлэх вэ?',
  ],
  'm03/d1-movie-finder': [
    0,
    'pipeline',
    'Two movies share a release year. What decides which one lands on page two?',
    'Хоёр кино нэг онд гарсан бол аль нь хоёр дахь хуудсанд орохыг юу шийдэх вэ?',
  ],
  'm03/d2-inventory': [
    0,
    'sequence',
    'Pause after both reads. Which number can already be out of date when the next write starts?',
    'Хоёр уншилтын дараа зогсоогоорой. Дараагийн бичилт эхлэхэд аль тоо хуучирсан байж болох вэ?',
  ],
  'm03/f3-issue-repository': [
    1,
    'flow',
    'Which changes need a whole document and which can the database carry out in one operation?',
    'Аль өөрчлөлтөд баримтыг бүтнээр нь авах хэрэгтэй вэ? Алийг нь ганц үйлдлээр хийх вэ?',
  ],
  'm04/d1-blog': [
    0,
    'sequence',
    'Watch the second query. Which IDs came from posts, and which fields came from authors?',
    'Хоёр дахь query-г ажиглаарай. Аль ID нь нийтлэлээс, аль талбар нь зохиогчоос ирэв?',
  ],
  'm04/b1-empty-roster': [
    1,
    'sequence',
    'Follow a single relationship. Where would you look for the stored link if the returned array were empty?',
    'Нэг холбоосыг дагаарай. Хоосон массив ирвэл хадгалсан холбоосыг хаанаас хайх вэ?',
  ],
  'm04/f4-comments': [
    0,
    'sequence',
    'If an issue has hundreds of comments, what lets you fetch those comments without growing the issue itself?',
    'Зуун сэтгэгдэлтэй ажлыг өөрийг нь томруулахгүйгээр сэтгэгдлүүдийг нь яаж авах вэ?',
  ],
  'm05/d1-slugs-softdelete': [
    0,
    'document-lab',
    'Switch from save to insertMany. Which derived field stopped appearing?',
    'save-аас insertMany руу шилжихэд аль тооцоолсон талбар алга болж байна вэ?',
  ],
  'm05/d2-sales-report': [
    0,
    'pipeline',
    'Pause just before grouping. What does one row represent at this point?',
    'Бүлэглэхийн өмнө зогсоогоорой. Яг одоо нэг мөр юуг илэрхийлж байна вэ?',
  ],
  'm05/f5-passwords': [
    0,
    'sequence',
    'If an unrelated field changes on a later save, what must stay untouched?',
    'Дараагийн хадгалалтаар өөр талбар солигдвол юу өөрчлөгдөх ёсгүй вэ?',
  ],
  'm05/f5-numbers-stats': [
    1,
    'pipeline',
    'Which stage changes the number of rows, and which one changes the shape of a row?',
    'Аль шат мөрийн тоог, аль нь мөрийн бүтцийг өөрчилж байна вэ?',
  ],
  'm06/d1-write-operations': [
    0,
    'graphql-try:2',
    'Try changing only the variables. Which parts of the response are fixed by the selection?',
    'Зөвхөн хувьсагчийг өөрчил. Хариуны аль хэсгийг сонгосон талбарууд тогтоодог вэ?',
  ],
  'm06/d2-library-api': [
    0,
    'selection-lab',
    'Remove the nested selection. Which functions stop running?',
    'Доторх сонголтыг аваарай. Ямар функцүүд дуудагдахаа болив?',
  ],
  'm06/f6-schema': [
    0,
    'nullability',
    'A lookup fails for one child. How much of its parent should the client still receive?',
    'Нэг хүүхэд талбарыг авч чадсангүй. Эцэг объектын аль хэсэг клиентэд үлдэх ёстой вэ?',
  ],
  'm07/d1-recipes-api': [
    0,
    'flow',
    'Which argument describes this request, and which describes the record you are resolving?',
    'Аль аргумент энэ хүсэлтийг, аль нь одоогийн бичлэгийг тайлбарлаж байна вэ?',
  ],
  'm07/b1-blank-events': [
    1,
    'tree:2',
    'Start at the error path and move upward. Where can the failure stop spreading?',
    'Алдааны замаас дээш дагаарай. Алдаа хаана зогсож болох вэ?',
  ],
  'm07/f7-resolvers': [
    1,
    'flow',
    'A child field needs a database read. Which resolver has enough information to ask for it?',
    'Дэд талбарт өгөгдлийн сангаас унших хэрэг гарлаа. Аль resolver-т хэрэгтэй мэдээлэл байна вэ?',
  ],
  'm08/d1-guarded-notes': [
    0,
    'flow',
    'Who is asking, and who owns this note? Find the point where both answers are available.',
    'Хэн хүсэлт гаргав? Энэ тэмдэглэл хэнийх вэ? Хоёр хариу хоёулаа бэлэн болох цэгийг олоорой.',
  ],
  'm08/b1-whoever-came-last': [
    0,
    'sequence',
    'Imagine a second person signing in halfway through. Which objects belong to just one request?',
    'Явцын дунд өөр хүн нэвтэрвэл яах вэ? Аль объект зөвхөн нэг хүсэлтэд хамаарах вэ?',
  ],
  'm08/f8-auth': [
    0,
    'sequence:2',
    'Which step turns a credential into the identity a resolver can use?',
    'Аль алхамд нэвтрэх мэдээлэл resolver ашиглаж болох хэрэглэгчийн мэдээлэл болж байна вэ?',
  ],
  'm09/d1-batch-it': [
    0,
    'batch-bench',
    'Try a repeated key and a missing key. How many result slots should survive?',
    'Давтагдсан болон байхгүй түлхүүрийг турш. Хариунд хэдэн байр үлдэх вэ?',
  ],
  'm09/d2-cursor-feed': [
    0,
    'cursor-lab',
    'Insert one new row between page requests. Which row do you see twice?',
    'Хоёр хуудас авахын хооронд нэг мөр нэм. Аль мөр хоёр харагдаж байна вэ?',
  ],
  'm09/b1-wrong-bylines': [
    0,
    'batch-bench',
    'Can every slot have a real person and still credit the wrong author?',
    'Бүх байр бодит хүнтэй мөртлөө зохиогч нь зөрөх боломжтой юу?',
  ],
  'm09/f9-loaders': [
    0,
    'loader-lab',
    'Double the number of issues. Which query count should stay the same?',
    'Ажлын тоог хоёр дахин өсгө. Аль query-гийн тоо хэвээр байх ёстой вэ?',
  ],
  'm09/f9-connections': [
    0,
    'tree',
    'Which fields describe one result, and which describe the page itself?',
    'Аль талбар нэг үр дүнг, аль нь хуудсыг бүхэлд нь тайлбарлах вэ?',
  ],
  'm10/d1-project-picker': [
    'm10/l2-testing-components',
    'ui-test',
    'How could your absence check pass even if the picker appears a moment later?',
  ],
  'm10/f10-issue-list': [
    'm10/l1-apollo-client',
    'sequence',
    'Which renders should appear before the client knows whether the list is empty?',
  ],
  'm11/d1-comment-thread': [
    'm11/l2-cache-updates',
    'optimistic-lab',
    'Reject the request. What should happen to the temporary comment?',
  ],
  'm11/b1-board-that-lies': [
    'm11/l1-normalized-cache',
    'cache',
    'If two cards point to the same issue, which change can reach both of them?',
  ],
  'm11/f11-create-move': [
    'm11/l2-cache-updates',
    'flow',
    'Compare creating a new member of a list with changing a field on an existing one. Which needs more information?',
  ],
  'm12/d1-load-more-feed': [
    'm12/l2-client-pagination',
    'pipeline:2',
    'Which incoming rows belong to this feed, and which describe a different filter?',
  ],
  'm12/f12-board': [
    'm12/l1-fragments',
    'flow',
    'If a card starts showing one more field, where should you declare that requirement?',
  ],
  'm13/f13-boot': [
    'm13/l1-full-stack',
    'sequence',
    'Imagine the database is unavailable. Which later steps should never run?',
  ],
  'm13/f13-due-dates': [
    'm13/l1-full-stack',
    'flow',
    'Which boundaries must agree on how to represent an issue without a due date?',
  ],
  'm13/b1-stale-names': [
    'm13/l2-owning-it',
    'flow',
    'Find the first place where the observed name differs from the expected one. How would you prove it?',
  ],
  'm13/d1-pin-issues': [
    'm13/l1-full-stack',
    'flow',
    'Use the due-date route as a rehearsal. At which layers could the pinned flag get lost?',
  ],
  'm14/d1-affected': [
    'm14/l1-boundaries',
    'flow',
    'Choose one component. Who depends on it, and which callers depend on them?',
  ],
  'm14/f14-manifest': [
    'm14/l2-monorepos',
    'blast-radius',
    'Follow dependencies in both directions. Which direction tells you what a plugin needs to start?',
  ],
  'm15/d1-scoped-loader': [
    'm15/l1-context',
    'sequence',
    'When two users request the same booking ID, what information makes their requests different?',
  ],
  'm15/b1-leaky-cache': [
    'm15/l2-cache-isolation',
    'tenant-cache',
    'Switch to the other organization. Did the database get another chance to filter the rows?',
  ],
  'm15/f15-context': [
    'm15/l1-context',
    'sequence',
    'At which boundary does a requested tenant become a verified membership?',
  ],
  'm16/d1-seat-claim': [
    'm16/l1-concurrency',
    'seat-race',
    'Let both customers read before either writes. Which check can still stop the second sale?',
  ],
  'm16/f16-intake': [
    'm16/l2-outbox',
    'dual-write',
    'Crash just after the first write. What evidence of the remaining work survives?',
  ],
  'm17/d1-warehouse': [
    'm17/l1-entities',
    'catalogue-lab',
    'Try the same code in two catalogues. Which fields must travel together?',
  ],
  'm17/f17-subgraphs': [
    'm17/l2-composition',
    'sequence',
    'When a query needs contact details, which service supplies the reference and which resolves it?',
  ],
  'm18/d1-shipping': [
    'm18/l1-runtime-contracts',
    'flow',
    'A caller bypasses TypeScript. Which checks still run at the server?',
  ],
  'm18/f18-triage': [
    'm18/l2-service-failures',
    'sequence',
    'If a response gets lost, why might the same expected version be stale on retry?',
  ],
  'm19/d1-retry-budget': [
    'm19/l1-queues',
    'retry-lab',
    'Spend the last retry. Should that change the decision for a permanent failure?',
  ],
  'm19/b1-early-ack': [
    'm19/l2-idempotency',
    'delivery-lab',
    'Stop the worker at a different point each time. Which ordering can silently lose the event?',
  ],
  'm19/f19-worker': [
    'm19/l2-idempotency',
    'delivery-lab',
    'After a crash, what distinguishes a repeated attempt from a new activity?',
  ],
  'm20/d1-safe-event': [
    'm20/l1-observability',
    'trace-desk',
    'Follow one event without reading a request body. Which identifiers keep its steps connected?',
  ],
  'm20/f20-dispatch': [
    'm20/l2-recovery',
    'flow',
    'After an unsuccessful dispatch, which persisted state is safe to retry?',
  ],
  'm21/d1-plugin-loading': [
    'm21/l1-plugin-ui',
    'flow',
    'A single importer rejects. How much of the rest of the page should still work?',
  ],
  'm21/f21-console': [
    'm21/l1-plugin-ui',
    'flow',
    'If a refresh fails, how can the operator tell old counts from a genuine zero?',
  ],
  'm21/f21-launch': [
    'm21/l2-release',
    'sequence',
    'Pause halfway through startup. Which resources would need to be closed now?',
  ],
  'm22/f22-http-context': [
    'm22/l1-http-boundaries',
    'sequence',
    'A valid identity requests the wrong tenant. Where must every transport reject it?',
  ],
  'm22/f22-queue-transport': [
    'm22/l2-queue-lifecycle',
    'sequence',
    'If the first promise resolves, what work might still fail?',
  ],
  'm23/b1-client-identity': [
    'm23/l1-client-boundaries',
    'sequence',
    'Switch organizations and watch for a network request. What could a missing request tell you?',
  ],
  'm23/f23-session': [
    'm23/l1-client-boundaries',
    'flow',
    'Which clients and cached data should stop belonging to the app on sign-out?',
  ],
  'm23/f23-inbox': [
    'm23/l2-view-states',
    'sequence',
    'Delay one response until the view changes. Which screen owns that result?',
  ],
  'm24/d1-model-class': [
    'm24/l1-plugin-anatomy',
    'sequence',
    'Where does a request acquire the model for its subdomain?',
  ],
  'm24/d2-guards': [
    'm24/l2-guards-and-messages',
    'sequence',
    'Which checks belong to the gateway, and which still belong to the plugin?',
  ],
  'm24/d3-live-tickets': [
    'm24/l3-subscriptions',
    'audience-lab',
    'A sale and a ticket both cross a shared channel. Which value should come from the session?',
  ],
  'm24/d4-ticket-board': [
    'm24/l4-frontend-stack',
    'tree',
    'Which values belong to the URL, which to the shared selection and which to the server?',
  ],
  'm24/d5-plugin': [
    'm24/l1-plugin-anatomy',
    'sequence',
    'Trace one request to the model. If another transport needs the same rule, where can both reach it?',
  ],
  'm24/b1-incident': [
    'm24/l3-subscriptions',
    'flow',
    'Pick a single event from the report. Where could two tenants accidentally meet?',
  ],
  'm25/d1-portal-identity': [
    'm25/l1-three-identities',
    'sequence',
    'At which point does the server know both the portal and the signed-in account?',
  ],
  'm25/d2-my-tickets': [
    'm25/l2-portal-resolvers',
    'portal-lab',
    'Compare a linked customer with an unlinked one. Which owner ID should reach the ticket query?',
  ],
  'm25/d3-portal-app': [
    'm25/l3-customer-app',
    'flow',
    'Which data could stay visible after sign-out if only the credential disappeared?',
  ],
  'm25/b1-wrong-portal': [
    'm25/l2-portal-resolvers',
    'portal-lab',
    'Keep the account and switch just the portal. Which permission should change?',
  ],
};

export function practiceGuide(key: string, authored: string[], items: Map<string, Item>, lang: string) {
  const link = guideIndex[key];
  if (!link) return { needs: authored };
  const [ref, kind, question, mn] = link;
  const lessonKey = typeof ref === 'number' ? authored[ref] : ref;
  const needs = [...new Set([...authored, lessonKey])];
  const lesson = items.get(lessonKey);
  if (!lesson || lesson.kind !== 'lesson') throw new Error('Missing earlier lesson for ' + key + ': ' + lessonKey);
  const demos = exampleBlocks(lesson.body);
  const [name, rank = '1'] = kind.split(':');
  const demo = demos.filter((d) => d.kind === name)[Number(rank) - 1];
  if (!demo) throw new Error('Missing ' + kind + ' for ' + key + ' in ' + lessonKey);
  const example: PracticeExample = {
    key: lessonKey,
    number: demos.indexOf(demo),
    source: demo.source,
    question: lang === 'mn' && mn ? mn : question,
    title: demo.title,
  };
  return { needs, example };
}
