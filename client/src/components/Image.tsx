import type { ImgHTMLAttributes } from "react";

type ImageProps = ImgHTMLAttributes<HTMLImageElement>;

export default function Image({ src, alt = "", ...props }: ImageProps) {
  return <img src={src} alt={alt} {...props} />;
}
