export function Logo({
  size = 34,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <img
      src="/logo.svg"
      width={size}
      height={size}
      className={className}
      alt="IziMarket"
      draggable={false}
    />
  );
}
