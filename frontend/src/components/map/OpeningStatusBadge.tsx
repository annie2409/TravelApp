interface Props {
  isOpen?: boolean;
}

export default function OpeningStatusBadge({ isOpen }: Props) {
  const color = isOpen === true
    ? 'bg-green-100 text-green-800'
    : isOpen === false
      ? 'bg-red-100 text-red-800'
      : 'bg-slate-100 text-slate-700';
  const label = isOpen === true ? '🟢 Open Now' : isOpen === false ? '🔴 Closed Now' : 'Current status unavailable';

  return (
    <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${color}`}>
      {label}
    </span>
  );
}
