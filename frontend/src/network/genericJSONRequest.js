import { handleErrors } from '../utils/promise';
import { API_URL, IS_HANKO_AUTH } from '../config';

// With Hanko the API may be on another origin, and the `hanko` cookie is only sent with 'include'
export const fetchCredentials = IS_HANKO_AUTH ? { credentials: 'include' } : {};

/**
 * Fetch data from an external JSON API
 * @param {string} url The url to fetch from
 * @param {RequestInit} [init={}}] Any specific init options you want to pass the fetch (such as an {@link AbortSignal})
 * @returns {Promise<*>} A promise that returns a JSON or an error
 */
export function fetchExternalJSONAPI(url, init = {}) {
  if (!init.headers) {
    init.headers = { 'Content-Type': 'application/json' };
  }
  init.headers['Content-Type'] = 'application/json';

  return fetch(url, {
    method: 'GET',
    ...init,
  })
    .then(handleErrors)
    .then((res) => {
      return res.json();
    });
}

export function fetchLocalJSONAPI(endpoint, token, method = 'GET', language = 'en') {
  const url = new URL(endpoint, API_URL);

  let headers = {
    'Content-Type': 'application/json',
    'Accept-Language': language.replace('-', '_'),
  };
  if (token) {
    headers['Authorization'] = `Token ${token}`;
  }
  return fetch(url.href, {
    method: method,
    headers: headers,
    ...fetchCredentials,
  })
    .then(handleErrors)
    .then((res) => {
      return res.json();
    });
}

export function fetchLocalJSONAPIWithAbort(
  endpoint,
  token,
  signal,
  method = 'GET',
  language = 'en',
) {
  const url = new URL(endpoint, API_URL);
  let headers = {
    'Content-Type': 'application/json',
    'Accept-Language': language.replace('-', '_'),
  };
  if (token) {
    headers['Authorization'] = `Token ${token}`;
  }
  return fetch(url.href, {
    method: method,
    headers: headers,
    signal: signal,
    ...fetchCredentials,
  })
    .then(handleErrors)
    .then((res) => {
      return res.json();
    });
}

export function pushToLocalJSONAPI(endpoint, payload, token, method = 'POST', language = 'en') {
  const url = new URL(endpoint, API_URL);
  return fetch(url.href, {
    method: method,
    headers: {
      'Content-Type': 'application/json',
      'Accept-Language': language.replace('-', '_'),
      Authorization: `Token ${token}`,
    },
    body: payload,
    ...fetchCredentials,
  })
    .then(handleErrors)
    .then((res) => {
      return res.json();
    });
}
