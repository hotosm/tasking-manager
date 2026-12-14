import { applyMiddleware, createStore, compose } from 'redux';
import thunk from 'redux-thunk';

import { createTransform, persistReducer, persistStore } from 'redux-persist';
import storage from 'redux-persist/lib/storage';

import { isHankoSession } from '../utils/login';
import { setItem } from '../utils/safe_storage';
import reducers from './reducers';

// For sessions from login.hotosm.org the OSM token stays in TM's backend and only lives
// in memory here; it is fetched again on every load. Legacy sessions keep theirs.
const hankoAuthTransform = createTransform(
  (authState) => (isHankoSession(authState.token) ? { ...authState, session: {} } : authState),
  null,
  { whitelist: ['auth'] },
);

// Whitelist, not blacklist: only durable state (session + preferences) is
// persisted. Transient state such as `loader` must never reach disk.
const persistConfig = {
  key: 'root',
  storage,
  whitelist: ['preferences', 'auth'],
  transforms: [hankoAuthTransform],
};

const persistedReducer = persistReducer(persistConfig, reducers);

const enhancers = [];

const composeEnhancers =
  (process.env.NODE_ENV === 'development' && window.__REDUX_DEVTOOLS_EXTENSION_COMPOSE__) ||
  compose;

const composedEnhancers = composeEnhancers(applyMiddleware(thunk), ...enhancers);

const store = createStore(persistedReducer, {}, composedEnhancers);

const persistor = persistStore(store);

store.subscribe(() => {
  setItem('mapShown', store.getState().preferences['mapShown']);
  setItem('action', store.getState().preferences['action']);
});

export { store, persistor };
