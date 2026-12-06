export function Toast({ text }: { text: string }) {
  return (
    <p
      role="status"
      className="fixed inset-x-0 top-[68px] z-40 mx-auto w-fit rounded-full border border-gold/45 bg-surface2 px-4 py-2 text-sm2 font-semibold text-goldBright shadow-pop"
    >
      {text}
    </p>
  );
}
