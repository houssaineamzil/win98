interface GlyphProps {
  readonly width: number;
  readonly height: number;
  readonly path: string;
}

const Glyph = ({ width, height, path }: GlyphProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={width}
    height={height}
    fill="none"
    aria-hidden="true"
  >
    <path fill="#000" fillRule="evenodd" clipRule="evenodd" d={path} />
  </svg>
);

export const MinimizeGlyph = () => (
  <Glyph width={8} height={9} path="M0 7h6v2H0z" />
);

export const MaximizeGlyph = () => (
  <Glyph width={9} height={9} path="M9 0H0v9h9V0zM8 2H1v6h7V2z" />
);

export const RestoreGlyph = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={8}
    height={9}
    fill="none"
    aria-hidden="true"
  >
    <path
      fill="#000"
      d="M2 0h6v2H2zM7 2h1v4H7zM2 2h1v1H2zM6 5h1v1H6zM0 3h6v2H0zM5 5h1v4H5zM0 5h1v4H0zM1 8h4v1H1z"
    />
  </svg>
);

export const CloseGlyph = () => (
  <Glyph
    width={8}
    height={7}
    path="M0 0h2v1h1v1h2V1h1V0h2v1H7v1H6v1H5v1h1v1h1v1h1v1H6V6H5V5H3v1H2v1H0V6h1V5h1V4h1V3H2V2H1V1H0V0z"
  />
);
