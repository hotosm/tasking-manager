import {
  dropOtherEditorSavedEdits,
  removeUnavailableImagerySources,
  setBackgroundHashParam,
} from '../idEditorContext';

describe('removeUnavailableImagerySources', () => {
  it('removes the unavailable Kontur imagery source', () => {
    const background = {
      sources: jest.fn(() => [
        { id: 'Bing' },
        { id: 'OpenAerialMapMosaic' },
        { id: 'EsriWorldImagery' },
      ]),
    };

    removeUnavailableImagerySources(background);

    expect(background.sources()).toEqual([{ id: 'Bing' }, { id: 'EsriWorldImagery' }]);
  });

  it('wraps each background source lookup only once', () => {
    const originalSources = jest.fn(() => [{ id: 'Bing' }]);
    const background = { sources: originalSources };

    removeUnavailableImagerySources(background);
    const filteredSources = background.sources;
    removeUnavailableImagerySources(background);

    expect(background.sources).toBe(filteredSources);
    expect(background.sources()).toEqual([{ id: 'Bing' }]);
    expect(originalSources).toHaveBeenCalledTimes(1);
  });

  it('forwards all source lookup arguments', () => {
    const originalSources = jest.fn(() => [{ id: 'Bing' }]);
    const background = { sources: originalSources };
    const extent = { min: [0, 0], max: [1, 1] };

    removeUnavailableImagerySources(background);
    background.sources(extent, 18, true);

    expect(originalSources).toHaveBeenCalledWith(extent, 18, true);
  });

  it('filters separate official and Sandbox background instances', () => {
    const createBackground = () => ({
      sources: () => [{ id: 'OpenAerialMapMosaic' }, { id: 'Bing' }],
    });
    const officialBackground = createBackground();
    const sandboxBackground = createBackground();

    removeUnavailableImagerySources(officialBackground);
    removeUnavailableImagerySources(sandboxBackground);

    expect(officialBackground.sources()).toEqual([{ id: 'Bing' }]);
    expect(sandboxBackground.sources()).toEqual([{ id: 'Bing' }]);
  });

  it('ignores a missing background', () => {
    expect(() => removeUnavailableImagerySources()).not.toThrow();
  });
});

describe('setBackgroundHashParam', () => {
  // iD reads the hash with URLSearchParams (utilStringQs), so compare the same
  // way rather than as raw strings -- how `:` and `{}` get percent-encoded is
  // irrelevant to it.
  const hashParams = () => new URLSearchParams(window.location.hash.replace(/^#/, ''));

  beforeEach(() => {
    window.history.replaceState(null, '', '#');
  });

  it('names a built-in source directly', () => {
    setBackgroundHashParam('EsriWorldImagery');
    expect(hashParams().get('background')).toEqual('EsriWorldImagery');
  });

  it('prefixes a custom template with custom:, as iD expects', () => {
    setBackgroundHashParam('https://example.com/{z}/{x}/{y}.png');
    expect(hashParams().get('background')).toEqual('custom:https://example.com/{z}/{x}/{y}.png');
  });

  it('asks for Bing explicitly when the project has no imagery', () => {
    setBackgroundHashParam(null);
    expect(hashParams().get('background')).toEqual('Bing');
    setBackgroundHashParam(undefined);
    expect(hashParams().get('background')).toEqual('Bing');
  });

  it('replaces a background left over from a previous project and keeps the rest of the hash', () => {
    window.history.replaceState(null, '', '#map=18.00/27.74/85.32&background=Bing');
    setBackgroundHashParam('EsriWorldImagery');
    expect(hashParams().get('background')).toEqual('EsriWorldImagery');
    expect(hashParams().get('map')).toEqual('18.00/27.74/85.32');
  });
});

describe('dropOtherEditorSavedEdits', () => {
  const OWNER_KEY = 'tm-id-saved-edits-editor';
  const createContext = (editorType, { locked = true } = {}) => {
    const history = { lock: jest.fn(() => locked), clearSaved: jest.fn() };
    return { __idEditorType: editorType, history: () => history, savedEdits: history };
  };

  beforeEach(() => localStorage.clear());

  it('drops OSM edits saved before the owner key existed when the Sandbox editor opens', () => {
    const context = createContext('sandbox');
    dropOtherEditorSavedEdits(context);
    expect(context.savedEdits.clearSaved).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(OWNER_KEY)).toEqual('sandbox');
  });

  it('drops Sandbox edits when the OSM editor opens', () => {
    localStorage.setItem(OWNER_KEY, 'sandbox');
    const context = createContext('official');
    dropOtherEditorSavedEdits(context);
    expect(context.savedEdits.clearSaved).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(OWNER_KEY)).toEqual('official');
  });

  it('keeps edits saved by the same editor', () => {
    localStorage.setItem(OWNER_KEY, 'sandbox');
    const sandbox = createContext('sandbox');
    dropOtherEditorSavedEdits(sandbox);
    expect(sandbox.savedEdits.clearSaved).not.toHaveBeenCalled();

    localStorage.clear();
    const official = createContext('official');
    dropOtherEditorSavedEdits(official);
    expect(official.savedEdits.clearSaved).not.toHaveBeenCalled();
    expect(localStorage.getItem(OWNER_KEY)).toBeNull();
  });

  it('keeps the owner when iD has no lock, so the next session drops the edits', () => {
    localStorage.setItem(OWNER_KEY, 'sandbox');
    const unlocked = createContext('official', { locked: false });
    dropOtherEditorSavedEdits(unlocked);
    expect(unlocked.savedEdits.clearSaved).not.toHaveBeenCalled();
    expect(localStorage.getItem(OWNER_KEY)).toEqual('sandbox');

    const next = createContext('official');
    dropOtherEditorSavedEdits(next);
    expect(next.savedEdits.clearSaved).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(OWNER_KEY)).toEqual('official');
  });

  it('does nothing for a context without an editor type', () => {
    const context = createContext(undefined);
    expect(() => dropOtherEditorSavedEdits(context)).not.toThrow();
    expect(() => dropOtherEditorSavedEdits(null)).not.toThrow();
    expect(context.savedEdits.clearSaved).not.toHaveBeenCalled();
  });

  it('does nothing when localStorage is unavailable', () => {
    const getItem = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    const context = createContext('sandbox');
    expect(() => dropOtherEditorSavedEdits(context)).not.toThrow();
    expect(context.savedEdits.clearSaved).not.toHaveBeenCalled();
    getItem.mockRestore();
  });
});
