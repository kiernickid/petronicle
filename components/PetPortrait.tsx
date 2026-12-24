type Coat = { fur: string; shade: string; ear: string; earShade: string };

const COATS: [RegExp, Coat][] = [
  [/black/i, { fur: "#4a4350", shade: "#3b3541", ear: "#2f2a35", earShade: "#26222b" }],
  [/brown|chocolate|liver|red|tabby/i, { fur: "#c98d5e", shade: "#b57b4e", ear: "#7d4726", earShade: "#6b3b1e" }],
  [/gr[ae]y|blue|silver/i, { fur: "#c5c8d0", shade: "#adb1bc", ear: "#7b808e", earShade: "#6a6f7c" }],
];
const GOLDEN: Coat = { fur: "#fff3dc", shade: "#f8e3ba", ear: "#b8622a", earShade: "#a25322" };

const EYES = (
  <>
    <circle cx="184" cy="160" r="11" fill="#2b1b2e" />
    <circle cx="276" cy="160" r="11" fill="#2b1b2e" />
    <circle cx="188" cy="156" r="3.5" fill="#fff" />
    <circle cx="280" cy="156" r="3.5" fill="#fff" />
  </>
);
const COLLAR = (
  <>
    <path d="M136 282c50 34 138 34 188 0l8 24c-56 40-148 40-204 0Z" fill="#b5341a" />
    <circle cx="230" cy="338" r="19" fill="#fff" />
    <circle cx="230" cy="338" r="7" fill="#f6b45a" />
  </>
);

/** A simple drawing of a dog or cat, tinted to the coat color on file. Decorative, so hidden from screen readers. */
export function PetPortrait({ species, color, breed }: { species: "dog" | "cat"; color: string | null; breed: string | null }) {
  const c = COATS.find(([pattern]) => pattern.test(color ?? ""))?.[1] ?? GOLDEN;
  const curly = /doodle|poodle|poo\b|bichon/i.test(breed ?? "");
  const body = (
    <>
      <path d="M62 420C62 306 128 246 230 246s168 60 168 174Z" fill={c.fur} />
      <path d="M300 254c62 26 98 86 98 166H318c10-60 4-120-18-166Z" fill={c.shade} />
    </>
  );
  const head = (
    <>
      <path d="M230 52c70 0 112 48 112 116 0 74-46 122-112 122s-112-48-112-122c0-68 42-116 112-116Z" fill={c.fur} />
      <path d="M286 66c36 20 56 56 56 102 0 74-46 122-112 122 60-30 84-140 56-224Z" fill={c.shade} />
    </>
  );

  if (species === "cat") {
    return (
      <svg className="portrait" viewBox="0 0 460 420" aria-hidden="true">
        {body}
        <path d="M128 152 118 26q46 12 88 50Z" fill={c.ear} />
        <path d="M332 152 342 26q-46 12-88 50Z" fill={c.earShade} />
        {head}
        <ellipse cx="230" cy="222" rx="46" ry="32" fill="#fff" />
        <path d="M216 200h28l-14 15Z" fill="#b5341a" />
        <path d="M230 214v8M230 222c-5 12-22 12-28 3M230 222c5 12 22 12 28 3" fill="none" stroke="#2b1b2e" strokeWidth="4" strokeLinecap="round" />
        <path d="M166 212 98 200M166 226l-68 8M294 212l68-12M294 226l68 8" fill="none" stroke="#2b1b2e" strokeWidth="3" strokeLinecap="round" />
        {EYES}
        {COLLAR}
      </svg>
    );
  }
  return (
    <svg className="portrait" viewBox="0 0 460 420" aria-hidden="true">
      {body}
      <path d="M152 74C74 66 44 176 74 248c20 34 66 10 78-62Z" fill={c.ear} />
      <path d="M308 74c78-8 108 102 78 174-20 34-66 10-78-62Z" fill={c.earShade} />
      {curly &&
        [[78, 236], [104, 254], [130, 234], [66, 204]].map(([x, y]) => (
          <g key={x}>
            <circle cx={x} cy={y} r="22" fill={c.ear} />
            <circle cx={460 - x!} cy={y} r="22" fill={c.earShade} />
          </g>
        ))}
      {head}
      {curly && (
        <>
          <circle cx="296" cy="78" r="29" fill={c.shade} />
          {[[164, 80, 29], [196, 56, 31], [264, 56, 31], [230, 46, 33], [230, 84, 27]].map(([x, y, r]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={c.fur} />
          ))}
        </>
      )}
      <ellipse cx="230" cy="226" rx="60" ry="46" fill="#fff" />
      <path d="M208 196c0-10 44-10 44 0 0 12-14 22-22 22s-22-10-22-22Z" fill="#2b1b2e" />
      <path d="M230 218v14M230 232c-6 16-28 16-36 4M230 232c6 16 28 16 36 4" fill="none" stroke="#2b1b2e" strokeWidth="5" strokeLinecap="round" />
      {EYES}
      {COLLAR}
    </svg>
  );
}
