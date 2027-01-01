import { act, render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';

import RapidEditor, { generateStartingHash, equalsUrlParameters } from '../rapidEditor';

const createTestStore = (rapidContext = { context: null, dom: null }) => {
  const initialState = {
    auth: { session: null },
    editor: { context: null, rapidContext },
    preferences: { locale: 'en' },
  };
  const reducer = (state = initialState, action) => {
    if (action.type === 'SET_RAPIDEDITOR') {
      return { ...state, editor: { ...state.editor, rapidContext: action.context } };
    }
    return state;
  };
  const store = createStore(reducer);
  jest.spyOn(store, 'dispatch');
  return store;
};

const createMockRapidContext = ({ initAsync = () => Promise.resolve() } = {}) => {
  const editSystem = {
    on: jest.fn(),
    off: jest.fn(),
    changes: jest.fn(() => ({ modified: [], created: [], deleted: [] })),
    saveBackup: jest.fn(),
  };
  return {
    editSystem,
    context: {
      locale: 'en',
      systems: { editor: editSystem },
      initAsync: jest.fn(initAsync),
    },
  };
};

const defaultProps = {
  setDisable: jest.fn(),
  gpxUrl: 'https://example.com/gpx/track',
  powerUser: false,
  showSidebar: true,
};

describe('equalsUrlParameters', () => {
  it('equals', () => {
    expect(
      equalsUrlParameters(
        new URLSearchParams('comment=something&presets=null'),
        new URLSearchParams('presets=null&comment=something'),
      ),
    ).toBeTruthy();
  });
  it('not equals', () => {
    expect(
      equalsUrlParameters(
        new URLSearchParams('comment=something&presets=null'),
        new URLSearchParams('comment=something'),
      ),
    ).toBeFalsy();
    expect(
      equalsUrlParameters(
        new URLSearchParams('comment=something&presets=null'),
        new URLSearchParams('presets=null'),
      ),
    ).toBeFalsy();
    expect(
      equalsUrlParameters(
        new URLSearchParams('comment=something&presets=null'),
        new URLSearchParams(''),
      ),
    ).toBeFalsy();
    expect(
      equalsUrlParameters(
        new URLSearchParams('comment=something&presets=null'),
        new URLSearchParams('comment=something&presets=null&data=extra'),
      ),
    ).toBeTruthy();
    expect(
      equalsUrlParameters(
        new URLSearchParams('comment=something&presets=null&data=extra'),
        new URLSearchParams('comment=something&presets=null'),
      ),
    ).toBeFalsy();
    expect(
      equalsUrlParameters(
        new URLSearchParams('comment=something1&presets=null'),
        new URLSearchParams('presets=null&comment=something2'),
      ),
    ).toBeFalsy();
    expect(
      equalsUrlParameters(
        new URLSearchParams('comment1=something&presets=null'),
        new URLSearchParams('presets=null&comment2=something'),
      ),
    ).toBeFalsy();
  });
});

describe('generateStartingHash', () => {
  it('only comment', () => {
    expect(generateStartingHash({ comment: 'random comment' }).toString()).toEqual(
      new URLSearchParams('comment=random comment').toString(),
    );
  });
  it('only presets', () => {
    expect(
      generateStartingHash({
        presets: ['barrier/gate', 'building', 'highway/motorway'],
      }).toString(),
    ).toEqual(new URLSearchParams('presets=barrier/gate,building,highway/motorway').toString());
  });
  it('only gpxUrl', () => {
    expect(generateStartingHash({ gpxUrl: 'https://example.com/gpx/track' }).toString()).toEqual(
      new URLSearchParams('data=https://example.com/gpx/track').toString(),
    );
  });
  it('only powerUser', () => {
    expect(generateStartingHash({ powerUser: true }).toString()).toEqual(
      new URLSearchParams('poweruser=true').toString(),
    );
    expect(generateStartingHash({ powerUser: false }).toString()).toEqual(
      new URLSearchParams('poweruser=false').toString(),
    );
  });
  it('only imagery', () => {
    expect(generateStartingHash({ imagery: 'https://example.com/{x}/{y}/{z}' }).toString()).toEqual(
      new URLSearchParams('background=custom:https://example.com/{x}/{y}/{z}').toString(),
    );
    expect(generateStartingHash({ imagery: 'Bing' }).toString()).toEqual(
      new URLSearchParams('background=Bing').toString(),
    );
  });
});

describe('RapidEditor lifecycle', () => {
  const originalRapid = window.Rapid;

  beforeEach(() => {
    window.history.replaceState(null, '', '/');
    window.Rapid = undefined;
    document.head.querySelectorAll('link[href*="rapid.css"]').forEach((node) => node.remove());
    document.body.querySelectorAll('script[src*="rapid.js"]').forEach((node) => node.remove());
  });

  afterEach(() => {
    window.Rapid = originalRapid;
    document.head.querySelectorAll('link[href*="rapid.css"]').forEach((node) => node.remove());
    document.body.querySelectorAll('script[src*="rapid.js"]').forEach((node) => node.remove());
  });

  it('removes the Rapid container dom node when unmounted', async () => {
    const dom = document.createElement('div');
    const { context } = createMockRapidContext();
    const store = createTestStore({ context, dom });

    let unmount;
    await act(async () => {
      ({ unmount } = render(
        <Provider store={store}>
          <RapidEditor {...defaultProps} />
        </Provider>,
      ));
    });

    const containerRoot = document.getElementById('rapid-container-root');
    expect(containerRoot.contains(dom)).toBe(true);

    unmount();
    expect(containerRoot.contains(dom)).toBe(false);
    expect(dom.parentNode).toBeNull();
  });

  it('does not attach edit listeners if initAsync resolves after unmount', async () => {
    let resolveInit;
    const initPromise = new Promise((resolve) => {
      resolveInit = resolve;
    });
    const dom = document.createElement('div');
    const { context, editSystem } = createMockRapidContext({ initAsync: () => initPromise });
    const store = createTestStore({ context, dom });

    const { unmount } = render(
      <Provider store={store}>
        <RapidEditor {...defaultProps} />
      </Provider>,
    );

    unmount();
    await act(async () => {
      resolveInit();
      await initPromise;
    });

    expect(editSystem.on).not.toHaveBeenCalled();
  });

  it('only dispatches SET_VISIBILITY on unmount, not on re-render', async () => {
    const dom = document.createElement('div');
    const { context } = createMockRapidContext();
    const store = createTestStore({ context, dom });

    let rerender;
    let unmount;
    await act(async () => {
      ({ rerender, unmount } = render(
        <Provider store={store}>
          <RapidEditor {...defaultProps} showSidebar={true} />
        </Provider>,
      ));
    });

    await act(async () => {
      rerender(
        <Provider store={store}>
          <RapidEditor {...defaultProps} showSidebar={false} />
        </Provider>,
      );
    });

    expect(store.dispatch).not.toHaveBeenCalledWith({ type: 'SET_VISIBILITY', isVisible: true });

    unmount();
    expect(store.dispatch).toHaveBeenCalledTimes(1);
    expect(store.dispatch).toHaveBeenCalledWith({ type: 'SET_VISIBILITY', isVisible: true });
  });

  it('does not inject duplicate Rapid stylesheet or script tags on remount', () => {
    const store = createTestStore();

    const firstRender = render(
      <Provider store={store}>
        <RapidEditor {...defaultProps} />
      </Provider>,
    );
    expect(document.head.querySelectorAll('link[href*="rapid.css"]')).toHaveLength(1);
    expect(document.body.querySelectorAll('script[src*="rapid.js"]')).toHaveLength(1);

    firstRender.unmount();

    const secondRender = render(
      <Provider store={store}>
        <RapidEditor {...defaultProps} />
      </Provider>,
    );
    expect(document.head.querySelectorAll('link[href*="rapid.css"]')).toHaveLength(1);
    const scripts = document.body.querySelectorAll('script[src*="rapid.js"]');
    expect(scripts).toHaveLength(1);

    const mockInstance = {
      embed: jest.fn(),
      systems: { ui: { started: false } },
      initAsync: jest.fn(() => Promise.resolve()),
    };
    window.Rapid = { Context: jest.fn(() => mockInstance) };

    act(() => {
      scripts[0].dispatchEvent(new Event('load'));
    });

    expect(window.Rapid.Context).toHaveBeenCalledTimes(1);
    secondRender.unmount();
  });
});
