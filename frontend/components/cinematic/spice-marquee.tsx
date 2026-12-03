/**
 * A slow marquee of spice names.
 *
 * The list is duplicated once and the whole strip is translated with a single
 * CSS animation, so there is no JavaScript running while it moves. It pauses
 * on hover and stops completely for visitors who prefer reduced motion.
 */

export type MarqueeItem = {
  label: string;
  note?: string;
};

export function SpiceMarquee({ items }: { items: MarqueeItem[] }) {
  if (!items.length) return null;
  const strip = [...items, ...items];
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        {strip.map((item, index) => (
          <span className="marquee-item" key={`${item.label}-${index}`}>
            <b>{item.label}</b>
            {item.note ? <em>{item.note}</em> : null}
            <i>✳</i>
          </span>
        ))}
      </div>
    </div>
  );
}
