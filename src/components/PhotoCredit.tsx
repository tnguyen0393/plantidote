type Credit = {
  author: string;
  license: string;
  license_url: string;
  source_url: string;
  attribution_text: string;
};

/** Author, license (linked), and source, kept off the photograph. */
export default function PhotoCredit({ image }: { image: Credit }) {
  return (
    <p className="credit">
      {image.attribution_text}{" "}
      <a href={image.license_url}>{image.license}</a>
      {" · "}
      <a href={image.source_url}>Source</a>
    </p>
  );
}
