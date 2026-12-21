import Image from "next/image";
import { cn } from "@/lib/utils";

const BLUR_DATA_URL =
  "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTYiIGhlaWdodD0iMTAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjE2IiBoZWlnaHQ9IjEwIiBmaWxsPSIjMWExYTFhIi8+PC9zdmc+";

interface PhotoFrameProps {
  src: string | null;
  alt: string;
  placeholderLabel: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  imageClassName?: string;
  hoverColor?: boolean;
}

/**
 * Displays photography in monochrome (grayscale + subtle contrast 1.05) with
 * hover-to-color, or an intentional 1px grid placeholder when no image is uploaded.
 */
export function PhotoFrame({
  src,
  alt,
  placeholderLabel,
  sizes,
  priority = false,
  className,
  imageClassName,
  hoverColor = true,
}: PhotoFrameProps) {
  if (!src) {
    return (
      <div
        aria-label={alt || placeholderLabel}
        className={cn(
          "relative flex h-full w-full items-center justify-center overflow-hidden bg-[#1a1a1a] text-[#737373]",
          className,
        )}
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      >
        <span className="border border-white/10 bg-[#141414]/90 px-3 py-1.5 font-mono text-[11px] tracking-wide text-[#a3a3a3]">
          {placeholderLabel}
        </span>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      priority={priority}
      placeholder="blur"
      blurDataURL={BLUR_DATA_URL}
      sizes={sizes}
      className={cn(
        "object-cover grayscale contrast-[1.05] transition-[filter,transform] duration-500 ease-out",
        hoverColor && "group-hover:grayscale-0 hover:grayscale-0",
        imageClassName,
      )}
    />
  );
}
