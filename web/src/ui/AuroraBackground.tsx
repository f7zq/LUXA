/* A quiet gold aurora behind every screen: two very soft glows drifting on a slow loop over the black
   background, one thin gold ring breathing under them, and a fixed grain layer for texture.
   Placement follows the visible empty area: on mobile the space below the photo band, on desktop the
   form column. Rules it keeps: it sits under the content and never takes a click; it animates only
   transform and opacity (30–40s, alternate, so there is no jump); it is still when the reader asks for
   reduced motion; it adds no dependency. */
export function AuroraBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* main glow: the empty space of the form column on desktop, the lower half on mobile */}
      <div className="absolute bottom-[-34%] start-[-26%] h-[92vmax] w-[92vmax] rounded-full bg-[radial-gradient(circle,rgba(216,177,94,0.17)_0%,rgba(216,177,94,0.075)_34%,rgba(216,177,94,0.02)_58%,transparent_70%)] motion-safe:animate-drift-a lg:bottom-auto lg:top-[-32%] lg:start-[-14%]" />

      {/* second glow, weaker and slower, in the opposite corner of the same visible area */}
      <div className="absolute end-[-30%] top-[38%] h-[74vmax] w-[74vmax] rounded-full bg-[radial-gradient(circle,rgba(233,200,121,0.12)_0%,rgba(233,200,121,0.05)_36%,transparent_68%)] motion-safe:animate-drift-b lg:bottom-[-28%] lg:end-auto lg:start-[-8%] lg:top-auto" />

      {/* one simple shape: a thin gold ring, mostly past the edge, breathing */}
      <div className="absolute bottom-[-26%] end-[-18%] h-[62vmin] w-[62vmin] rounded-full border border-gold/[0.18] motion-safe:animate-breathe lg:bottom-[-30%] lg:end-auto lg:start-[-4%] lg:h-[70vmin] lg:w-[70vmin]" />

      <div className="aurora-grain absolute inset-0" />
    </div>
  );
}
