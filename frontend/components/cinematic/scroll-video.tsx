"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useScrollTimeline } from "@/lib/motion/use-scroll-timeline";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";
import { videoTimeFromProgress } from "@/lib/motion/progress.mjs";
import { STORY_VIDEOS } from "@/lib/story-videos";
import type { StoryVideo } from "@/lib/story-videos";

/**
 * A video whose playback position follows the scroll position.
 *
 * Reuses the existing scroll timeline, so scrolling up plays it in reverse. On phones and when
 * reduced motion is requested the video is never downloaded and the poster is shown instead.
 */
export function ScrollVideo({ video, children }: { video: StoryVideo; children?: ReactNode }) {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const targetRef = useRef(0);
  const reduced = useReducedMotion();
  const [narrow, setNarrow] = useState(false);
  const [nearViewport, setNearViewport] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 760px)");
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  // Only start downloading when the section is within about one screen of the viewport.
  useEffect(() => {
    const element = sectionRef.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setNearViewport(true);
      },
      { rootMargin: "100% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const staticOnly = reduced || narrow;

  const onUpdate = useCallback(
    ({ progress }: { progress: number }) => {
      const element = videoRef.current;
      if (!element || staticOnly) return;
      targetRef.current = videoTimeFromProgress(progress, element.duration);
      if (!element.seeking && Math.abs(element.currentTime - targetRef.current) > 0.02) {
        element.currentTime = targetRef.current;
      }
    },
    [staticOnly],
  );

  useScrollTimeline(sectionRef, { onUpdate });

  const onLoadedMetadata = useCallback(() => {
    const element = videoRef.current;
    const section = sectionRef.current;
    if (!element || !section || staticOnly) return;
    const raw = Number.parseFloat(section.style.getPropertyValue("--scroll-progress") || "0");
    targetRef.current = videoTimeFromProgress(Number.isFinite(raw) ? raw : 0, element.duration);
    if (Math.abs(element.currentTime - targetRef.current) > 0.02) {
      element.currentTime = targetRef.current;
    }
  }, [staticOnly]);

  // A seek that finished while the target kept moving: catch up to the latest target.
  const onSeeked = useCallback(() => {
    const element = videoRef.current;
    if (element && Math.abs(element.currentTime - targetRef.current) > 0.02) {
      element.currentTime = targetRef.current;
    }
  }, []);

  return (
    <section
      ref={sectionRef}
      className="scroll-video"
      aria-label={video.alt}
      style={{ height: staticOnly ? "auto" : `${video.heightVh ?? 300}vh`, position: "relative" }}
    >
      <div
        style={{
          position: staticOnly ? "relative" : "sticky",
          top: 0,
          height: staticOnly ? "60vh" : "100vh",
          overflow: "hidden",
        }}
      >
        {staticOnly ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={video.poster}
            alt={video.alt}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <video
            ref={videoRef}
            src={nearViewport ? video.src : undefined}
            poster={video.poster}
            muted
            playsInline
            preload={nearViewport ? "auto" : "none"}
            aria-label={video.alt}
            onLoadedMetadata={onLoadedMetadata}
            onSeeked={onSeeked}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        )}
        {video.caption ? <p className="scroll-video-caption">{video.caption}</p> : null}
        {children}
      </div>
    </section>
  );
}

/** Renders every video listed in `lib/story-videos.ts`, in order. Renders nothing when empty. */
export function StoryVideos() {
  if (STORY_VIDEOS.length === 0) return null;
  return (
    <>
      {STORY_VIDEOS.map((video) => (
        <ScrollVideo key={video.id} video={video} />
      ))}
    </>
  );
}
