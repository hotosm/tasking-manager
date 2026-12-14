import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';

import api from './apiClient';

export const AUTH_STATUS_ENDPOINT = 'system/authentication/status/';
export const HANKO_LINK_ENDPOINT = 'system/authentication/hanko/link/';

// Hanko session state: the HOT account logged in on this browser, if any
export const useAuthStatusQuery = (enabled = true) => {
  const fetchAuthStatus = async (signal) => {
    const response = await api().get(AUTH_STATUS_ENDPOINT, { signal });
    return response.data;
  };

  return useQuery({
    queryKey: ['auth-status'],
    queryFn: ({ signal }) => fetchAuthStatus(signal),
    enabled,
  });
};

// For an OSM session: is it linked, and which HOT account is logged in on this browser
export const useHankoLinkQuery = (enabled = true) => {
  const token = useSelector((state) => state.auth.token);
  const fetchHankoLink = async (signal) => {
    const response = await api(token).get(HANKO_LINK_ENDPOINT, { signal });
    return response.data;
  };

  return useQuery({
    queryKey: ['hot-account-link', token],
    queryFn: ({ signal }) => fetchHankoLink(signal),
    enabled,
    staleTime: Infinity,
  });
};
