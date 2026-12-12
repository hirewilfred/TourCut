"use client";

type PreviewVideoProps = {
  src: string;
  poster?: string | null;
  label: string;
};

export function PreviewVideo({ src, poster, label }: PreviewVideoProps) {
  return (
    <div className="bg-black" onContextMenu={(event) => event.preventDefault()}>
      <video
        controls
        playsInline
        preload="metadata"
        poster={poster ?? undefined}
        src={src}
        aria-label={label}
        controlsList="nodownload"
        disablePictureInPicture
        onContextMenu={(event) => event.preventDefault()}
        className="aspect-video w-full bg-black"
      />
    </div>
  );
}
