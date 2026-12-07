/* One place that answers whether this browser can read a word aloud, so a speaker button can say so instead of
   doing nothing when it cannot. Five screens used to carry their own copy of this; a browser without speech
   synthesis left all five silent with no explanation. */
export function canSpeak(): boolean {
  /* Feature-detected on the method itself, not on the property name: a browser can carry speechSynthesis with no
     usable speak(), and a check that only asks whether the name exists would call that supported. */
  return (
    typeof window !== 'undefined' &&
    typeof SpeechSynthesisUtterance !== 'undefined' &&
    typeof window.speechSynthesis?.speak === 'function'
  );
}

/* Returns false when nothing was spoken, so the caller can tell the reader instead of leaving the tap unanswered. */
export function speak(text: string, lang = 'en-GB'): boolean {
  if (!canSpeak()) return false;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    window.speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}
