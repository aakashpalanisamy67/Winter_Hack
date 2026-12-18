// Kari Shea, CC0. Provenance and encoding notes in docs/IMAGE_ASSET_AUDIT.md.
export default function Present() {
  return (
    <img
      className="present"
      src="/winter-1440.webp"
      srcSet="/winter-720.webp 720w, /winter-1440.webp 1440w"
      sizes="(max-width:760px) 90vw, (max-width:1280px) 47vw, 585px"
      width="1440"
      height="960"
      fetchPriority="high"
      alt="Gifts wrapped in gold and black paper with red twine beneath a lit Christmas tree"
    />
  );
}
