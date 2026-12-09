import { Link as RouterLink } from "react-router-dom";
import type { AnchorHTMLAttributes } from "react";

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
};

export default function Link({ href, ...props }: LinkProps) {
  if (/^(https?:|mailto:|tel:)/.test(href)) {
    return <a href={href} {...props} />;
  }

  return <RouterLink to={href} {...props} />;
}
