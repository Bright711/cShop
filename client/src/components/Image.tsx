import type { ImgHTMLAttributes } from "react";

type ImageProps = ImgHTMLAttributes<HTMLImageElement>;

const neutralImage = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" rx="12" fill="#F3F4F6"/><path d="M47 111h66a8 8 0 0 0 8-8V57a8 8 0 0 0-8-8H47a8 8 0 0 0-8 8v46a8 8 0 0 0 8 8Z" fill="none" stroke="#9CA3AF" stroke-width="6"/><circle cx="61" cy="68" r="7" fill="#9CA3AF"/><path d="m43 101 23-22 16 15 13-12 24 22" fill="none" stroke="#9CA3AF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
)}`

export default function Image({ src, alt = "", ...props }: ImageProps) {
  return (
    <img
      src={src || neutralImage}
      alt={alt}
      onError={(event) => {
        if (event.currentTarget.src !== neutralImage) event.currentTarget.src = neutralImage;
      }}
      {...props}
    />
  );
}
