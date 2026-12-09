import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import SearchPanel from '../components/SearchPanel';
import FilterPanel from '../components/FilterPanel';
import { TYPE_OPTIONS, activeFilterCount } from '../lib/options';
import VehicleCard, { VehicleCardSkeleton } from '../components/VehicleCard';
import { EmptyState, ErrorState, Notice, Segmented, Sheet } from '../components/ui';
import Icon from '../components/Icon';
import { api, readError } from '../lib/api';
import { criteriaQuery, readCriteria, readFilters, remember, toQuery } from '../lib/search';
import { categoryLabel, fmtRange, plural } from '../lib/format';
import useTitle from '../lib/useTitle';

export default function Results() {
  const [params, setParams] = useSearchParams();
  const criteria = useMemo(() => readCriteria(params), [params]);
  const filters = useMemo(() => readFilters(params), [params]);
  const [draft, setDraft] = useState(criteria);
  const [editing, setEditing] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const typeWord = categoryLabel(criteria.type);
  useTitle(`${criteria.type === 'bike' ? 'Bikes' : 'Cars'}${criteria.location ? ` in ${criteria.location}` : ''}`);

  useEffect(() => {
    setDraft(criteria);
    remember(criteria);
  }, [criteria]);

  const apiQuery = params.toString();
  useEffect(() => {
    const ctrl = new AbortController();
    setState((s) => ({ ...s, status: 'loading' }));
    const p = Object.fromEntries(new URLSearchParams(apiQuery));
    api
      .get('/vehicles', { params: p, signal: ctrl.signal })
      .then(({ data }) => setState({ status: 'ready', data }))
      .catch((err) => {
        if (ctrl.signal.aborted) return;
        const e = readError(err);
        setState({ status: 'error', error: e });
        if (e.status === 400) setEditing(true);
      });
    return () => ctrl.abort();
  }, [apiQuery, attempt]);

  const write = useCallback(
    (next, { push = false } = {}) => setParams(toQuery(next), { replace: !push }),
    [setParams]
  );
  const updateFilters = (patch) => write({ ...criteria, ...filters, ...patch });
  const clearFilters = () => write({ ...criteria, sort: filters.sort });
  const runSearch = (c) => {
    setEditing(false);
    // Switching vehicle type resets type-specific filters.
    const keep = c.type === criteria.type ? filters : { sort: filters.sort };
    write({ ...c, ...keep }, { push: true });
  };
  const switchType = (type) => runSearch({ ...criteria, type });

  const data = state.data;
  const results = data?.results || [];
  const filterCount = activeFilterCount(filters);
  const hasDates = criteria.start && criteria.end;
  const query = criteriaQuery(criteria);
  const loading = state.status === 'loading';
  const dateError = state.status === 'error' && state.error.status === 400;

  const summary = (
    <div className="summary">
      <Icon name={criteria.type === 'bike' ? 'bike' : 'car'} size={20} />
      <div className="summary__text">
        <strong>{criteria.location || 'Any location'}</strong>
        <span className="num">{hasDates ? fmtRange(criteria.start, criteria.end) : 'Add dates'}</span>
      </div>
      <button type="button" className="btn btn--ghost btn--sm" aria-expanded={editing} onClick={() => setEditing((e) => !e)}>
        <Icon name={editing ? 'x' : 'edit'} size={16} />
        {editing ? 'Close' : 'Edit'}
      </button>
    </div>
  );

  return (
    <div className="results page-enter">
      <div className="results__bar">
        <div className="wrap results__bar-inner">
          <Segmented label="Vehicle type" options={TYPE_OPTIONS} value={criteria.type} onChange={switchType} className="results__type" />
          <div className="results__summary-mobile">{summary}</div>
          <div className={`results__search ${editing ? 'is-open' : ''}`}>
            <SearchPanel
              value={draft}
              onChange={(p) => setDraft((d) => ({ ...d, ...p }))}
              onSubmit={runSearch}
              variant="bar"
              showType={false}
              submitLabel="Update"
            />
          </div>
        </div>
      </div>

      <div className="wrap results__layout">
        <aside className="results__filters" aria-label="Filters">
          <div className="results__filters-head">
            <h2>Filters</h2>
            {filterCount > 0 && (
              <button type="button" className="btn btn--quiet btn--sm" onClick={clearFilters}>
                Clear all
              </button>
            )}
          </div>
          {data ? <FilterPanel facets={data.facets} filters={filters} onChange={updateFilters} /> : <div className="skeleton" style={{ height: 240 }} />}
        </aside>

        <section className="results__main" aria-labelledby="results-title" aria-busy={loading}>
          <div className="results__head">
            <div>
              <h1 id="results-title" className="results__title">
                {data ? (
                  <>
                    {plural(data.total, categoryLabel(criteria.type, 1), typeWord)}
                    {criteria.location ? ` in ${criteria.location}` : ''}
                  </>
                ) : (
                  <>Finding {typeWord}…</>
                )}
              </h1>
              <p className="results__sub" aria-live="polite">
                {data && hasDates && data.availableCount !== null
                  ? `${data.availableCount} available · ${plural(data.days, 'day')}, ${fmtRange(criteria.start, criteria.end)}`
                  : data && !hasDates
                    ? 'Add dates to see availability and trip totals'
                    : ' '}
              </p>
            </div>
            <div className="results__tools">
              <button type="button" className="btn btn--ghost btn--sm results__filter-btn" onClick={() => setSheet(true)}>
                <Icon name="sliders" size={18} />
                Filters
                {filterCount > 0 && <span className="count-badge">{filterCount}</span>}
              </button>
              <label className="sort">
                <span className="visually-hidden">Sort by</span>
                <select className="select select--sm" value={filters.sort} onChange={(e) => updateFilters({ sort: e.target.value })}>
                  <option value="recommended">Price: low to high</option>
                  <option value="price_desc">Price: high to low</option>
                </select>
              </label>
            </div>
          </div>

          {state.status === 'error' && !dateError && <ErrorState message={state.error.message} onRetry={() => setAttempt((n) => n + 1)} />}

          {dateError && (
            <EmptyState icon="calendar" title="Check your dates" actions={<button type="button" className="btn" onClick={() => setEditing(true)}>Edit dates</button>}>
              {state.error.message}
            </EmptyState>
          )}

          {data && !loading && data.total > 0 && data.availableCount === 0 && (
            <Notice tone="warn" icon="calendar" className="notice--appear results__notice">
              Every {categoryLabel(criteria.type, 1)} here is booked for {fmtRange(criteria.start, criteria.end)}.{' '}
              <button type="button" className="link link-btn" onClick={() => setEditing(true)}>
                Try other dates
              </button>
              {criteria.location && (
                <>
                  {' '}or{' '}
                  <button type="button" className="link link-btn" onClick={() => runSearch({ ...criteria, location: '' })}>
                    any location
                  </button>
                </>
              )}
              .
            </Notice>
          )}

          {data && !loading && data.total === 0 && (
            <EmptyState
              icon={criteria.type === 'bike' ? 'bike' : 'car'}
              title={filterCount ? 'Nothing matches those filters' : `No ${typeWord}${criteria.location ? ` in ${criteria.location}` : ''} yet`}
              actions={
                <>
                  {filterCount > 0 && (
                    <button type="button" className="btn" onClick={clearFilters}>
                      Clear filters
                    </button>
                  )}
                  {!filterCount && criteria.location && (
                    <button type="button" className="btn" onClick={() => runSearch({ ...criteria, location: '' })}>
                      Search all locations
                    </button>
                  )}
                  <button type="button" className="btn btn--ghost" onClick={() => switchType(criteria.type === 'bike' ? 'car' : 'bike')}>
                    Browse {criteria.type === 'bike' ? 'cars' : 'bikes'} instead
                  </button>
                </>
              }
            >
              {filterCount
                ? `${plural(filterCount, 'filter')} applied. Loosen one to see more ${typeWord}.`
                : 'Try another city, or switch vehicle type.'}
            </EmptyState>
          )}

          {(loading || (data && data.total > 0)) && state.status !== 'error' && (
            <div className={`grid ${loading && data ? 'grid--refreshing' : ''}`} role="list">
              {loading && !data
                ? Array.from({ length: 6 }, (_, i) => (
                    <div role="listitem" key={i}>
                      <VehicleCardSkeleton />
                    </div>
                  ))
                : results.map((v, i) => (
                    <div role="listitem" key={v.id} style={{ '--i': Math.min(i, 8) }} className="grid__item">
                      <VehicleCard vehicle={v} query={query} priority={i < 3} />
                    </div>
                  ))}
            </div>
          )}
        </section>
      </div>

      <Sheet
        title="Filters"
        open={sheet}
        onClose={() => setSheet(false)}
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={clearFilters} disabled={!filterCount}>
              Clear
            </button>
            <button type="button" className="btn btn--accent btn--block" onClick={() => setSheet(false)}>
              {loading ? 'Updating…' : `Show ${plural(data?.total ?? 0, categoryLabel(criteria.type, 1), typeWord)}`}
            </button>
          </>
        }
      >
        {data && <FilterPanel facets={data.facets} filters={filters} onChange={updateFilters} />}
      </Sheet>
    </div>
  );
}
