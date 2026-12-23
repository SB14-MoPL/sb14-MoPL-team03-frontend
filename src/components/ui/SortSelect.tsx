interface SortSelectProps<T extends string> {
  value: T;
  options: {value: T; label: string}[];
  onChange: (value: T) => void;
}

export default function SortSelect<T extends string>({value, options, onChange}: SortSelectProps<T>) {
  return (
    <select
      aria-label='정렬'
      value={value}
      onChange={event => onChange(event.target.value as T)}
      className='h-11 shrink-0 rounded-md border border-gray-700 bg-gray-800 px-2.5 text-body3-m text-gray-300'
    >
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
