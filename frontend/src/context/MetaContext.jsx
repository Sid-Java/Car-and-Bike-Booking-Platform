import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';

// Real locations, today's date (IST, from the server) and booking limits for every search control.
const localToday = () => {
  const d = new Date(Date.now() + 5.5 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
};

const FALLBACK = { locations: [], counts: null, today: localToday(), limits: { maxRentalDays: 30, maxAdvanceDays: 180 }, loaded: false };
const MetaContext = createContext(FALLBACK);

export function MetaProvider({ children }) {
  const [meta, setMeta] = useState(FALLBACK);
  useEffect(() => {
    let alive = true;
    api
      .get('/meta')
      .then(({ data }) => alive && setMeta({ ...data, loaded: true }))
      .catch(() => alive && setMeta((m) => ({ ...m, loaded: true, failed: true })));
    return () => {
      alive = false;
    };
  }, []);
  return <MetaContext.Provider value={meta}>{children}</MetaContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useMeta = () => useContext(MetaContext);
