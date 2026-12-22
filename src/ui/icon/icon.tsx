import { type IconName, largeIcons } from "@/shared/icon-name";

interface IconProps {
  readonly name: IconName;
  readonly size?: 16 | 32;
  readonly className?: string | undefined;
  readonly title?: string;
}

export const iconUrl = (name: IconName, size: 16 | 32): string =>
  size === 32 && largeIcons.has(name)
    ? `/icons/32/${name}.png`
    : `/icons/${name}.png`;

export const Icon = ({ name, size = 32, className, title }: IconProps) => (
  <img
    src={iconUrl(name, size)}
    width={size}
    height={size}
    alt=""
    draggable={false}
    className={className}
    title={title}
    // Without a 32px file, the 16px one stays sharp instead of blurry.
    style={{ imageRendering: "pixelated" }}
  />
);
