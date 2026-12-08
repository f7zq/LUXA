/* A disabled control says why in one visible line, so a reader is never left guessing what is missing.
   The line describes the real state that holds the button back, not a made-up reason. */
export function DisabledNote({ text }: { text: string }) {
  return <p className="m-0 mt-1.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.7] text-ink3">{text}</p>;
}
