import { Link } from 'react-router-dom';
import { Plate, Price, SpecList } from './ui';
import Icon from './Icon';
import { inr, plural } from '../lib/format';

export default function VehicleCard({ vehicle, query, priority = false }) {
  const unavailable = vehicle.available === false;
  const href = `/vehicles/${vehicle.id}${query ? `?${query}` : ''}`;
  return (
    <article className={`vcard ${unavailable ? 'vcard--off' : ''}`}>
      <Plate vehicle={vehicle} className="vcard__plate" eager={priority} sizes="(min-width: 1100px) 33vw, (min-width: 640px) 50vw, 100vw">
        <div className="vcard__tags">
          {vehicle.bodyType && <span className="badge badge--plate">{vehicle.bodyType}</span>}
          {unavailable && <span className="badge badge--danger">Booked for your dates</span>}
        </div>
      </Plate>
      <div className="vcard__body">
        <div className="vcard__title">
          <p className="eyebrow">{vehicle.brand}</p>
          <h3>
            <Link to={href} className="vcard__link">
              {vehicle.name}
            </Link>
          </h3>
        </div>
        <SpecList vehicle={vehicle} compact />
        <div className="vcard__foot">
          <div className="vcard__price">
            <Price amount={vehicle.price} />
            {vehicle.quote && (
              <span className="vcard__total num">
                {inr(vehicle.quote.total)} for {plural(vehicle.quote.days, 'day')}
              </span>
            )}
          </div>
          <span className={`vcard__cta ${unavailable ? '' : 'vcard__cta--go'}`} aria-hidden="true">
            {unavailable ? 'Other dates' : 'View'}
            <Icon name="arrowRight" size={18} />
          </span>
        </div>
      </div>
    </article>
  );
}

export function VehicleCardSkeleton() {
  return (
    <div className="vcard vcard--skeleton" aria-hidden="true">
      <div className="skeleton" style={{ aspectRatio: '16 / 10', borderRadius: 'var(--r)' }} />
      <div className="vcard__body">
        <div className="skeleton" style={{ height: 12, width: '30%' }} />
        <div className="skeleton" style={{ height: 26, width: '65%' }} />
        <div className="skeleton" style={{ height: 14, width: '80%' }} />
        <div className="skeleton" style={{ height: 28, width: '45%', marginTop: 8 }} />
      </div>
    </div>
  );
}
