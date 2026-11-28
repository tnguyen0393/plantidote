import derivatives from "@/data/image-derivatives.json";
import { resizedCreditSuffix } from "@/lib/photo-credit";

type Credit = {
  author: string;
  license: string;
  license_url: string;
  source_url: string;
  attribution_text: string;
  modifications?: readonly string[] | null;
};

/** Author, license (linked), and source, kept off the photograph. */
export default function PhotoCredit({ plantId, image }: { plantId: string; image: Credit }) {
  const at = image.attribution_text.indexOf(image.license);
  const before = at >= 0 ? image.attribution_text.slice(0, at) : `${image.attribution_text} `;
  const after = at >= 0 ? image.attribution_text.slice(at + image.license.length) : "";
  const siteResized =
    (derivatives as Record<string, { resized?: boolean }>)[plantId]?.resized === true;
  const resized = resizedCreditSuffix(siteResized, image.attribution_text, image.modifications);
  return (
    <p className="credit">
      {before}
      <a href={image.license_url}>{image.license}</a>
      {after}
      {resized}
      {" · "}
      <a href={image.source_url}>Source</a>
    </p>
  );
}
