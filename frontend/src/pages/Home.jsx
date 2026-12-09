import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SearchPanel from '../components/SearchPanel';
import VehicleCard, { VehicleCardSkeleton } from '../components/VehicleCard';
import { Plate, ErrorState } from '../components/ui';
import Icon from '../components/Icon';
import { api, readError } from '../lib/api';
import { useMeta } from '../context/MetaContext';
import { criteriaQuery, defaultDates, recall, remember } from '../lib/search';
import { inr } from '../lib/format';
import useTitle from '../lib/useTitle';

export default function Home() {
  useTitle(null);
  const meta = useMeta();
  const navigate = useNavigate();
  const [criteria, setCriteria] = useState(() => {
    const last = recall();
    const fresh = { type: 'car', location: '', ...defaultDates(meta.today) };
    // Reuse the last search, but never with dates that have already passed.
    return last && last.start >= meta.today ? { ...fresh, ...last } : { ...fresh, type: last?.type || 'car', location: last?.location || '' };
  });
  const [lineup, setLineup] = useState({ car: null, bike: null });
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (lineup[criteria.type]) return undefined;
    const ctrl = new AbortController();
    setError(null);
    api
      .get('/vehicles', { params: { type: criteria.type }, signal: ctrl.signal })
      .then(({ data }) => setLineup((l) => ({ ...l, [criteria.type]: data.results })))
      .catch((err) => !ctrl.signal.aborted && setError(readError(err).message));
    return () => ctrl.abort();
  }, [criteria.type, lineup, reload]);

  const list = lineup[criteria.type];
  // Hero subject: the vehicle an admin featured, else the highest daily rate with a photo.
  const heroes = useMemo(() => {
    const pick = (arr) => {
      if (!arr) return null;
      const withPhoto = arr.filter((v) => v.image);
      return withPhoto.find((v) => v.featured) || [...withPhoto].sort((a, b) => b.price - a.price)[0] || null;
    };
    return { car: pick(lineup.car), bike: pick(lineup.bike) };
  }, [lineup]);
  const hero = heroes[criteria.type];

  // Warm the other category so the hero swap is instant.
  useEffect(() => {
    const other = criteria.type === 'car' ? 'bike' : 'car';
    if (!lineup[other] && list) {
      api.get('/vehicles', { params: { type: other } }).then(({ data }) => setLineup((l) => ({ ...l, [other]: data.results }))).catch(() => {});
    }
  }, [criteria.type, list, lineup]);

  const update = (patch) => setCriteria((c) => ({ ...c, ...patch }));
  const search = (c) => {
    remember(c);
    navigate(`/search?${criteriaQuery(c)}`);
  };

  const label = criteria.type === 'bike' ? 'bikes' : 'cars';
  const cityCount = meta.locations.length;

  return (
    <div className="home page-enter">
      <section className="hero wrap" aria-labelledby="hero-title">
        <div className="hero__stage">
          {['car', 'bike'].map((t) =>
            heroes[t] ? (
              <Plate
                key={t}
                vehicle={heroes[t]}
                eager
                className={`hero__plate ${criteria.type === t ? 'is-active' : ''}`}
                sizes="100vw"
              />
            ) : null
          )}
          {!hero && <div className="plate hero__plate is-active" aria-hidden="true" />}
          <div className="hero__copy">
            <p className="eyebrow hero__eyebrow">Self-drive rentals{cityCount ? ` · ${cityCount} cities` : ''}</p>
            <h1 id="hero-title" className="hero__title">
              Cars &amp; bikes,
              <br />
              by the day.
            </h1>
          </div>
          {hero && (
            <Link to={`/vehicles/${hero.id}?${criteriaQuery(criteria)}`} className="hero__caption">
              <span>
                {hero.brand} {hero.name}
              </span>
              <span className="hero__caption-price num">{inr(hero.price)}/day</span>
              <Icon name="arrowRight" size={16} />
            </Link>
          )}
        </div>
        <div className="hero__search">
          <SearchPanel value={criteria} onChange={update} onSubmit={search} submitLabel={`Find ${label}`} />
        </div>
      </section>

      <section className="wrap section" aria-labelledby="lineup-title">
        <div className="section__head">
          <div>
            <p className="eyebrow">The lineup</p>
            <h2 id="lineup-title" className="section__title">
              {criteria.type === 'bike' ? 'Bikes' : 'Cars'} ready to book
            </h2>
          </div>
          {list?.length > 0 && (
            <Link to={`/search?${criteriaQuery(criteria)}`} className="btn btn--ghost btn--sm">
              See all {list.length} <Icon name="arrowRight" size={16} />
            </Link>
          )}
        </div>
        {error ? (
          <ErrorState
            message={error}
            onRetry={() => {
              setLineup((l) => ({ ...l, [criteria.type]: null }));
              setReload((n) => n + 1);
            }}
          />
        ) : (
          <div className="rail" role="list">
            {(list ? [...list].sort((a, b) => a.price - b.price).slice(0, 4) : Array.from({ length: 4 })).map((v, i) => (
              <div role="listitem" key={v?.id || i}>
                {v ? <VehicleCard vehicle={v} query={criteriaQuery(criteria)} /> : <VehicleCardSkeleton />}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="wrap section steps" aria-labelledby="how-title">
        <h2 id="how-title" className="visually-hidden">
          How booking works
        </h2>
        <ol className="steps__list">
          <li>
            <span className="steps__n">01</span>
            <h3>Search</h3>
            <p>Cars or bikes, a city, your dates.</p>
          </li>
          <li>
            <span className="steps__n">02</span>
            <h3>Compare</h3>
            <p>Every card shows the daily rate and your trip total.</p>
          </li>
          <li>
            <span className="steps__n">03</span>
            <h3>Book</h3>
            <p>Confirm in one step. Cancel up to the day before pickup.</p>
          </li>
        </ol>
      </section>
    </div>
  );
}
