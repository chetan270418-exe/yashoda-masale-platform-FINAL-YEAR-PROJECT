import Image from "next/image";

type BrandLogoProps = {
  /**
   * "seal" crops the circular badge to the monogram for the header and footer.
   * "full" shows the complete badge with the arched wordmark.
   */
  variant?: "seal" | "full";
  className?: string;
  priority?: boolean;
  /** Accessible description. Pass an empty string for a decorative mark. */
  alt?: string;
};

const SOURCE = "/brand/yashoda-masale-logo.png";

/**
 * The Yashoda Masale brand mark.
 *
 * The source file is the sponsor-supplied artwork with its black background
 * removed to a transparent PNG, so it sits correctly on both the cream and the
 * dark surfaces without a blend mode.
 */
export function BrandLogo({ variant = "seal", className, priority = false, alt = "Yashoda Masale" }: BrandLogoProps) {
  return (
    <span className={["brand-logo", `brand-logo-${variant}`, className].filter(Boolean).join(" ")}>
      <Image
        src={SOURCE}
        alt={alt}
        width={variant === "full" ? 220 : 64}
        height={variant === "full" ? 147 : 64}
        priority={priority}
        className="brand-logo-image"
      />
    </span>
  );
}
