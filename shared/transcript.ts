// A voice call's transcript, built from GPT-Live's transcript deltas. Shared so the server (which
// saves it) and the panel (which shows it live) build the same turns.

export interface SpokenTurn {
  role: 'user' | 'assistant';
  text: string;
  /** "code": a snippet the mentor put in the panel, not speech. "typed": typed by the learner during the call. */
  kind?: 'code' | 'typed';
  /** Milliseconds from the start of the call. */
  start?: number;
  end?: number;
}

/** Short acknowledgements said while the other side talks. */
const BACKCHANNEL = /^(m+|mm+|hmm+|mhm|uh[- ]?huh|yeah|yep|yes|ok|okay|right|sure|got it|i see|ah|oh)$/i;
/** A backchannel this soon after the mentor's last words counts as said during its sentence. */
const DURING_MS = 1500;

/** Drops transcription notes like "[sigh]" (sometimes cut to "[sigh") and tidies spaces. */
export const cleanSpeech = (s: string) =>
  s
    .replace(/\[[a-z][a-z ]{0,24}(\]|$)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/ +([,.;!?])/g, '$1')
    .trim();

const isBackchannel = (s: string) => BACKCHANNEL.test(cleanSpeech(s).replace(/[.,!?…]+/g, '').trim());

const sentenceEnd = /[.!?]\s*$/;

// GPT-Live can interleave words from both speakers for several seconds.
// Use each speaker's clock so one side can finish after the other pauses.
function continues(prev: SpokenTurn, other: SpokenTurn, start?: number) {
  if (start === undefined || other.start === undefined) return false;
  if (start < other.start) return true; // delayed transcription of earlier speech
  if (prev.end === undefined || other.end === undefined) return false;
  const gap = start - prev.end;
  if (gap > DURING_MS) return false;
  if (other.end > prev.end && start >= other.end && sentenceEnd.test(other.text)) return false;
  if (prev.end > other.start) return true;
  // Consecutive 200 ms chunks can meet at the same boundary, e.g. a
  // question mark arriving just after the first word of the answer.
  return gap <= 400 && !sentenceEnd.test(prev.text);
}

export function addDelta(
  turns: SpokenTurn[],
  role: SpokenTurn['role'],
  delta: string,
  start?: number,
  end?: number,
  from = 0,
) {
  // Never merge across a change of lesson, exercise or assessment.
  const last = turns.length > from ? turns.at(-1) : undefined;
  const prev = turns.length > from + 1 ? turns.at(-2) : undefined;
  let target = last?.role === role && !last.kind ? last : undefined;
  // A final punctuation token may arrive just after a typed follow-up.
  if (last?.kind === 'typed' && prev?.role === role && !prev.kind && /^[.,!?;:]+$/.test(delta.trim())) {
    target = prev;
  }
  if (last && !last.kind && last.role !== role && prev?.role === role && !prev.kind) {
    const during = prev.end === undefined || last.start === undefined || last.start - prev.end < DURING_MS;
    if (role === 'assistant' && during && !sentenceEnd.test(prev.text) && isBackchannel(last.text)) {
      turns.pop();
      target = prev;
    } else if (continues(prev, last, start)) {
      target = prev;
    }
  }
  if (!target) {
    turns.push({ role, text: delta, start, end });
    return;
  }
  // A fresh utterance after a pause sometimes arrives without a leading
  // space. Adjacent tokens (including identifiers) must stay untouched.
  const pause = start !== undefined && target.end !== undefined ? start - target.end : 0;
  if (
    pause > 0 && /^[A-Z]/.test(delta) &&
    (/[.!?]$/.test(target.text) || (pause >= 600 && /[a-z0-9]$/.test(target.text)))
  ) {
    target.text += ' ';
  }
  target.text += delta;
  if (end !== undefined) target.end = Math.max(target.end ?? end, end);
}

/** The turns worth keeping, cleaned: empty ones (only "[sigh]", say) are dropped. */
export const finalTurns = (turns: SpokenTurn[]) =>
  turns
    .map((t) => (t.kind ? t : { ...t, text: cleanSpeech(t.text) }))
    .filter((t) => t.text.trim());
