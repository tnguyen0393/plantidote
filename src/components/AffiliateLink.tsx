import type { ReactNode } from "react";
import Disclosure from "./Disclosure";

type Props = {
  href?: string;
  children?: ReactNode;
};

/**
 * Affiliate slot. Real hrefs come from Affiliate & Compliance Ops.
 * TODO(Affiliate & Compliance Ops): pass the seller URL. No cloaking, no hardcoded prices.
 * When href is set this renders a sponsored link with the disclosure beside it.
 * Until then it renders the dashed placeholder only.
 */
export default function AffiliateLink({ href, children }: Props) {
  if (!href) {
    return (
      <p className="placeholder">
        <strong>Affiliate link. </strong>
        Affiliate links coming soon — disclosure placeholder
      </p>
    );
  }
  return (
    <p className="affiliate">
      <Disclosure />{" "}
      <a href={href} rel="sponsored nofollow" target="_blank">
        {children}
      </a>
    </p>
  );
}
