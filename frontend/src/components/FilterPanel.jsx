import { useId } from 'react';
import { inr } from '../lib/format';

function ChipGroup({ legend, options, selected, onToggle }) {
  if (!options || options.length < 2) return null;
  return (
    <fieldset className="filters__group">
      <legend className="filters__legend">{legend}</legend>
      <div className="chips">
        {options.map((o) => (
          <button key={o} type="button" className="chip" aria-pressed={selected.includes(o)} onClick={() => onToggle(o)}>
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function FilterPanel({ facets, filters, onChange }) {
  const priceId = useId();
  if (!facets) return null;
  const toggle = (key) => (value) => {
    const list = filters[key];
    onChange({ [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] });
  };
  const price = facets.price;
  const step = price && price.max - price.min > 5000 ? 500 : 100;
  const sliderMax = price ? Math.ceil(price.max / step) * step : 0;
  const sliderMin = price ? Math.floor(price.min / step) * step : 0;
  const current = Number(filters.maxPrice) || sliderMax;
  const seatOptions = (facets.seats || []).filter((s) => s > 1);

  return (
    <div className="filters">
      <ChipGroup legend="Body style" options={facets.bodyTypes} selected={filters.body} onToggle={toggle('body')} />
      <ChipGroup legend="Transmission" options={facets.transmissions} selected={filters.transmission} onToggle={toggle('transmission')} />
      <ChipGroup legend="Fuel" options={facets.fuels} selected={filters.fuel} onToggle={toggle('fuel')} />
      {seatOptions.length > 1 && (
        <fieldset className="filters__group">
          <legend className="filters__legend">Seats</legend>
          <div className="chips">
            {seatOptions.map((s) => (
              <button
                key={s}
                type="button"
                className="chip"
                aria-pressed={Number(filters.seats) === s}
                onClick={() => onChange({ seats: Number(filters.seats) === s ? '' : String(s) })}
              >
                {s}+ seats
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {price && price.max > price.min && (
        <div className="filters__group">
          <div className="filters__range-head">
            <label className="filters__legend" htmlFor={priceId}>
              Max daily rate
            </label>
            <output htmlFor={priceId} className="num filters__range-value">
              {filters.maxPrice ? inr(current) : 'Any'}
            </output>
          </div>
          <input
            id={priceId}
            type="range"
            className="range"
            min={sliderMin}
            max={sliderMax}
            step={step}
            value={current}
            onChange={(e) => {
              const v = Number(e.target.value);
              onChange({ maxPrice: v >= sliderMax ? '' : String(v) });
            }}
            aria-valuetext={filters.maxPrice ? `${inr(current)} per day` : 'Any price'}
          />
          <div className="filters__range-scale num" aria-hidden="true">
            <span>{inr(sliderMin)}</span>
            <span>{inr(sliderMax)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
