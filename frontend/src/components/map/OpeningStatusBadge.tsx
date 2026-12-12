interface Props {
  isOpen?: boolean;
}

export default function OpeningStatusBadge({ isOpen }: Props) {
  const variant = isOpen === true
    ? 'badge-success'
    : isOpen === false
      ? 'badge-danger'
      : 'badge-neutral';
  const label = isOpen === true ? '🟢 Open Now' : isOpen === false ? '🔴 Closed Now' : 'Current status unavailable';

  return (
    <span className={variant}>
      {label}
    </span>
  );
}
