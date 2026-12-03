"use client";

import { useState, useEffect } from 'react';
import { createKpiEngine } from './kpiEngine';
import { useMonth } from '@/components/providers/MonthProvider';

const dataCache = {};
const dataCacheTimestamps = {};
const fetchPromises = {};

export function clearKpiClientCache(month = null) {
  if (month && dataCache[month]) {
    delete dataCache[month];
    delete dataCacheTimestamps[month];
    delete fetchPromises[month];
    return;
  }
  Object.keys(dataCache).forEach((k) => {
    delete dataCache[k];
    delete dataCacheTimestamps[k];
    delete fetchPromises[k];
  });
}

export function useKpiData(monthOverride) {
  const { selectedMonth } = useMonth();
  const targetMonth = (monthOverride && monthOverride !== 'undefined') 
    ? monthOverride 
    : (selectedMonth && selectedMonth !== 'undefined' ? selectedMonth : 'live');
  const [data, setData] = useState(dataCache[targetMonth] || null);
  const [loading, setLoading] = useState(!dataCache[targetMonth]);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function fetchData(retries = 2) {
      const now = Date.now();
      const lastFetch = dataCacheTimestamps[targetMonth] || 0;
      const isLiveMonth = targetMonth === 'live' || targetMonth === '2026-11' || targetMonth === '2026-12';
      // Invalidate live data if older than 10 seconds; archive data if older than 60 seconds
      const isFresh = (now - lastFetch) < (isLiveMonth ? 10000 : 60000);

      if (dataCache[targetMonth]) {
        if (isMounted) {
          setData(dataCache[targetMonth]);
          setLoading(false);
          setError(null);
        }
        if (isFresh) return;
      }

      setLoading(true);
      try {
        if (!fetchPromises[targetMonth]) {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout

          fetchPromises[targetMonth] = fetch(`/api/data?month=${targetMonth}&_t=${Date.now()}`, { 
            signal: controller.signal,
            cache: 'no-store'
          })
            .then(async res => {
              clearTimeout(timeoutId);
              if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || `HTTP ${res.status}: Failed to fetch data`);
              }
              return res.json();
            })
            .catch(err => {
              clearTimeout(timeoutId);
              delete fetchPromises[targetMonth];
              throw err;
            });
        }
        
        const rawData = await fetchPromises[targetMonth];
        delete fetchPromises[targetMonth];
        
        if (!rawData.dailyProduction || !rawData.lines) {
          throw new Error('Invalid data format received from API');
        }

        const engine = createKpiEngine(rawData);
        const processedData = {
          stats: engine.getOverallStats(),
          dailyTrends: engine.getDailyTrends(),
          insights: engine.getInsights(),
          lines: engine.getLinePerformance(),
          rawEngine: engine
        };

        dataCache[targetMonth] = processedData;
        dataCacheTimestamps[targetMonth] = Date.now();

        if (isMounted) {
          setData(processedData);
          setError(null);
        }
      } catch (err) {
        console.error("useKpiData fetch error:", err);
        delete fetchPromises[targetMonth];
        if (retries > 0) {
          setTimeout(() => {
            if (isMounted) fetchData(retries - 1);
          }, 800);
          return;
        }
        if (isMounted) setError(err.message || 'Error loading data');
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [targetMonth]);

  return { ...data, loading, error };
}
