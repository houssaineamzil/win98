import type { IconName } from "@/shared/icon-name";

interface IconProps {
  readonly name: IconName;
  readonly size?: number;
  readonly className?: string | undefined;
  readonly title?: string;
}

export const Icon = ({ name, size = 32, className, title }: IconProps) => (
  <img
    src={`/icons/${name}.png`}
    width={size}
    height={size}
    alt=""
    draggable={false}
    className={className}
    title={title}
  />
);
