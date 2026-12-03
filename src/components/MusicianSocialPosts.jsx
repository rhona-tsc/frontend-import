import { cloudinaryImage } from "../utils/cloudinaryImage.js";
import { useRef, useState } from "react";
import PropTypes from "prop-types";
import Title from "./Title";

const MusicianSocialPosts = ({ posts }) => {
  const carouselRef = useRef(null);
  const [failedImages, setFailedImages] = useState(() => new Set());
  const [failedVideos, setFailedVideos] = useState(() => new Set());
  const mediaPosts = posts.filter(post =>
    (post.videoUrl && !failedVideos.has(post.videoUrl)) ||
    (post.imageUrl && !failedImages.has(post.imageUrl)),
  );

  if (!mediaPosts.length) return null;

  const scroll = (direction) => {
    const carousel = carouselRef.current;
    if (!carousel) return;
    carousel.scrollBy({
      left:
        direction === "left"
          ? -carousel.clientWidth * 0.8
          : carousel.clientWidth * 0.8,
      behavior: "smooth",
    });
  };

  return (
    <section className="mt-12 w-full" aria-label="Social highlights">
      <div className="flex items-end justify-between gap-4">
        <div className="text-2xl">
          <Title text1="SOCIAL" text2="HIGHLIGHTS" />
        </div>
        {mediaPosts.length > 1 ? (
          <div className="flex gap-2 pb-1">
            <button
              type="button"
              onClick={() => scroll("left")}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-white text-xl text-gray-700 transition hover:border-[#ff6667] hover:text-[#d94f50]"
              aria-label="Previous social highlights"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => scroll("right")}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-white text-xl text-gray-700 transition hover:border-[#ff6667] hover:text-[#d94f50]"
              aria-label="Next social highlights"
            >
              ›
            </button>
          </div>
        ) : null}
      </div>

      <div
        ref={carouselRef}
        className="mt-3 flex snap-x snap-mandatory gap-1 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {mediaPosts.map((post, index) => (
          <div
            key={post.key}
            className="relative h-[220px] w-[180px] flex-none snap-start overflow-hidden bg-black sm:h-[260px] sm:w-[210px] lg:h-[280px] lg:w-[225px]"
          >
            {post.videoUrl && !failedVideos.has(post.videoUrl) ? (
              <video
                src={post.videoUrl}
                poster={post.imageUrl || undefined}
                controls
                playsInline
                preload="none"
                controlsList="nodownload noremoteplayback"
                disablePictureInPicture
                aria-label={`Play performance highlight ${index + 1}`}
                className="h-full w-full object-contain"
                onPlay={event => {
                  carouselRef.current?.querySelectorAll('video').forEach(video => {
                    if (video !== event.currentTarget) video.pause();
                  });
                }}
                onError={() => setFailedVideos(previous => new Set([...previous, post.videoUrl]))}
              />
            ) : <img
              src={cloudinaryImage(post.imageUrl, 1200)}
              alt={`${post.platform} performance highlight`}
              className="h-full w-full object-cover"
              loading="lazy"
              onError={() => setFailedImages((previous) => new Set([...previous, post.imageUrl]))}
              referrerPolicy="no-referrer"
            />}
            {failedVideos.has(post.videoUrl) && <span className="absolute bottom-2 left-2 rounded bg-black/80 px-2 py-1 text-xs text-white">Video unavailable</span>}
          </div>
        ))}
      </div>
    </section>
  );
};

MusicianSocialPosts.propTypes = {
  posts: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      platform: PropTypes.string.isRequired,
      imageUrl: PropTypes.string,
      videoUrl: PropTypes.string,
    }),
  ).isRequired,
};

export default MusicianSocialPosts;
