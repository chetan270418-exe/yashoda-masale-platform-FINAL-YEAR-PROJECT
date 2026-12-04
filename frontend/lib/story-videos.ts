/**
 * Scroll-scrubbed story videos.
 *
 * To add a video: put the MP4 and a WebP poster in `public/videos/` (or on a CDN and use the full
 * URL), then add one entry here. Nothing else needs to change; `StoryVideos` renders every entry in
 * order. While the list is empty nothing is rendered, so the homepage keeps working without footage.
 *
 * Encode every clip with frequent keyframes so scrubbing is smooth, for example:
 *   ffmpeg -i in.mp4 -vf "scale=1280:-2,fps=24" -c:v libx264 -crf 24 -g 1 -pix_fmt yuv420p -an out.mp4
 */
export type StoryVideo = {
  id: string;
  /** MP4 (H.264) with a keyframe on every frame or every other frame. */
  src: string;
  /** Poster image, also shown on phones and when reduced motion is requested. */
  poster: string;
  /** Describes the video for people who cannot see it. */
  alt: string;
  /** Scroll length of the section in viewport heights. Defaults to 300. */
  heightVh?: number;
  /** Short caption shown over the video. Must describe behaviour that exists in the backend. */
  caption?: string;
};

export const STORY_VIDEOS: StoryVideo[] = [];
