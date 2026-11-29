import Image from "next/image";

export function BrandMark({ size = 40 }: { size?: number }) {
  return <Image src="/icon.svg" alt="" width={size} height={size} className="brand-mark" unoptimized />;
}
