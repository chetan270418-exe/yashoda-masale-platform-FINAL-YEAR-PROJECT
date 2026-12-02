"use client";

import type { CSSProperties, ElementType } from "react";
import { tokenizeWords } from "@/lib/motion/progress.mjs";

type SplitTextProps = {
  text: string;
  /** Element to render. Defaults to a span. */
  as?: ElementType;
  /**
   * "words" keeps the real text in the DOM, so screen readers read the
   * sentence normally. "chars" splits every glyph and therefore needs an
   * accessible copy of the sentence for assistive technology.
   */
  mode?: "words" | "chars";
  className?: string;
  /** Seconds between two consecutive words. */
  stagger?: number;
};

/**
 * Word-by-word (or character-by-character) text reveal.
 *
 * The words are real text nodes, so the copy stays selectable, translatable
 * and readable by assistive technology. Motion is driven by CSS transitions on
 * the `--word-index` custom property, which means the reveal can also be
 * scrubbed by a scroll timeline without any JavaScript per word.
 */
export function SplitText({ text, as, mode = "words", className, stagger = 0.055 }: SplitTextProps) {
  const Tag = (as ?? "span") as ElementType;

  if (mode === "chars") {
    return (
      <Tag className={["split-text", "split-text-chars", className].filter(Boolean).join(" ")}>
        <span className="sr-only">{text}</span>
        <span aria-hidden="true" className="split-text-visual">
          {Array.from(text).map((character, index) => (
            <span
              key={`${character}-${index}`}
              className="split-word"
              style={{ "--word-index": index, "--word-stagger": `${stagger}s` } as CSSProperties}
            >
              {character}
            </span>
          ))}
        </span>
      </Tag>
    );
  }

  let wordIndex = 0;
  return (
    <Tag className={["split-text", className].filter(Boolean).join(" ")}>
      {tokenizeWords(text).map((token, index) => {
        if (/^\s+$/.test(token)) return token;
        const current = wordIndex;
        wordIndex += 1;
        return (
          <span
            key={`word-${index}`}
            className="split-word"
            style={{ "--word-index": current, "--word-stagger": `${stagger}s` } as CSSProperties}
          >
            {token}
          </span>
        );
      })}
    </Tag>
  );
}
