export declare const DARK_SPICE_BLUR: string;
export declare const WARM_SPICE_BLUR: string;
export declare const CREAM_SPICE_BLUR: string;
export declare function imageBlurProps(tone?: "dark" | "warm" | "cream"): {
  placeholder: "blur";
  blurDataURL: string;
};
