import Image from "next/image";

/** A product picture in the 4:5 frame everything is shot in. */
export function Photo({ src, alt, sizes, eager, className = "" }: {
  src: string | null | undefined; alt: string; sizes: string; eager?: boolean; className?: string;
}) {
  return (
    <div className={`relative aspect-4/5 overflow-hidden bg-tile ${className}`}>
      {src && <Image src={src} alt={alt} fill sizes={sizes} className="object-cover" loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} />}
    </div>
  );
}
