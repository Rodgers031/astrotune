type FilterChipProps = {
  label: string;
  active?: boolean;
  onClick?: () => void;
};
export function FilterChip({
  label,
  active = false,
  onClick
}: FilterChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-11 shrink-0 rounded-full px-4 text-[13px] font-semibold transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B] active:scale-[.97] ${active ? 'bg-[#D6F24B] text-[#0A0A0C]' : 'bg-[#17171A] text-[#9A9AA0] hover:text-white'}`}>
      
      {label}
    </button>);

}