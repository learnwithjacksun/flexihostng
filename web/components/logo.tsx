import Image from "next/image";

const ICON_RATIO = 99 / 109;
const WORDMARK_RATIO = 448 / 67;

function Themed({
  light,
  dark,
  height,
  ratio,
  priority,
}: {
  light: string;
  dark: string;
  height: number;
  ratio: number;
  priority: boolean;
}) {
  const width = Math.round(height * ratio);
  return (
    <>
      <Image src={light} alt="" width={width} height={height} priority={priority} className="dark:hidden" style={{ height, width: "auto" }} />
      <Image src={dark} alt="" width={width} height={height} priority={priority} className="hidden dark:block" style={{ height, width: "auto" }} />
    </>
  );
}

/** Icon + wordmark lockup. `height` is the wordmark height; the icon is scaled to match. */
export function Logo({ height = 20, priority = false }: { height?: number; priority?: boolean }) {
  return (
    <span role="img" aria-label="FlexiHost" className="flex items-center gap-2">
      <Themed light="/brand/icon-purple.png" dark="/brand/icon-white.png" height={Math.round(height * 1.5)} ratio={ICON_RATIO} priority={priority} />
      <Themed light="/brand/wordmark-purple.png" dark="/brand/wordmark-white.png" height={height} ratio={WORDMARK_RATIO} priority={priority} />
    </span>
  );
}
