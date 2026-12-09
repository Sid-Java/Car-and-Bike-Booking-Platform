export const TYPE_OPTIONS = [
  { value: 'car', label: 'Cars', icon: 'car' },
  { value: 'bike', label: 'Bikes', icon: 'bike' },
];

export function activeFilterCount(f) {
  return f.body.length + f.transmission.length + f.fuel.length + (f.seats ? 1 : 0) + (f.maxPrice ? 1 : 0);
}
