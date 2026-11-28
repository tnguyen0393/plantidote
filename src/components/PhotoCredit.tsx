type Credit = {
  author: string;
  license: string;
  license_url: string;
  source_url: string;
  attribution_text: string;
};

/** Author, license (linked), and source, kept off the photograph. */
export default function PhotoCredit({ image }: { image: Credit }) {
  const at = image.attribution_text.indexOf(image.license);
  const before = at >= 0 ? image.attribution_text.slice(0, at) : `${image.attribution_text} `;
  const after = at >= 0 ? image.attribution_text.slice(at + image.license.length) : "";
  return (
    <p className="credit">
      {before}
      <a href={image.license_url}>{image.license}</a>
      {after}
      {" · "}
      <a href={image.source_url}>Source</a>
    </p>
  );
}
