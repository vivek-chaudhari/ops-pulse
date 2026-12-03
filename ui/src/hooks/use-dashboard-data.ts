import { useCallback, useEffect, useState } from 'react';
import { fetchDashboard, fetchServices } from '../services/dashboard.service';
import { DashboardResponse, ServicesResponse } from '../types/dashboard.types';
import { shiftIsoDate } from '../utils/format.utils';

export function useDashboardData() {
  const [servicesInfo, setServicesInfo] = useState<ServicesResponse | null>(null);
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [selectedService, setSelectedService] = useState<string>('all');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState<number>(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchServices(controller.signal)
      .then((info) => {
        setServicesInfo(info);
        if (!info.datasetRange.maxDate) return;
        const defaultTo = info.datasetRange.maxDate;
        const rawFrom = shiftIsoDate(defaultTo, -6);
        const defaultFrom =
          rawFrom < info.datasetRange.minDate ? info.datasetRange.minDate : rawFrom;
        setFromDate((prev) => prev || defaultFrom);
        setToDate((prev) => prev || defaultTo);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Unable to load service metadata.');
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchDashboard(
      {
        service: selectedService,
        from: fromDate || undefined,
        to: toDate || undefined,
      },
      controller.signal
    )
      .then((data) => {
        setDashboard(data);
        setFromDate((prev) => prev || data.filters.from);
        setToDate((prev) => prev || data.filters.to);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Unable to load dashboard analytics.');
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [selectedService, fromDate, toDate, reloadToken]);

  const datasetRange = dashboard?.datasetRange ?? servicesInfo?.datasetRange;

  const applyRelativePreset = useCallback(
    (days: number | 'all') => {
      if (!datasetRange?.maxDate) return;
      if (days === 'all') {
        setFromDate(datasetRange.minDate);
        setToDate(datasetRange.maxDate);
        return;
      }
      const nextTo = datasetRange.maxDate;
      const rawFrom = shiftIsoDate(nextTo, -(days - 1));
      setFromDate(rawFrom < datasetRange.minDate ? datasetRange.minDate : rawFrom);
      setToDate(nextTo);
    },
    [datasetRange]
  );

  const resetFilters = useCallback(() => {
    setSelectedService('all');
    applyRelativePreset(7);
  }, [applyRelativePreset]);

  const retry = useCallback(() => {
    setReloadToken((t) => t + 1);
  }, []);

  return {
    servicesInfo,
    dashboard,
    datasetRange,
    selectedService,
    setSelectedService,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    loading,
    error,
    applyRelativePreset,
    resetFilters,
    retry,
  };
}
