import '@testing-library/jest-dom';
import { act, render } from '@testing-library/react';
import maplibregl from 'maplibre-gl';

import { ProjectsMap } from '../projectsMap';

jest.mock('../../../utils/isWebglSupported', () => ({
  __esModule: true,
  default: () => true,
}));

const someProjects = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [0, 0] },
      properties: { projectId: 1 },
    },
  ],
};
const noProjects = { type: 'FeatureCollection', features: [] };

// a minimal stand-in for the maplibre map: records the 'projects' source and
// lets the test decide when the map finishes loading
const mockMap = () => {
  const sources = {};
  const loadHandlers = [];
  const map = {
    addControl: () => map,
    addImage: jest.fn(),
    addLayer: jest.fn(),
    addSource: jest.fn((name, source) => {
      // maplibre throws here too
      if (sources[name]) throw new Error(`Source "${name}" already exists.`);
      const added = { data: source.data, setData: jest.fn((data) => (added.data = data)) };
      sources[name] = added;
    }),
    getSource: (name) => sources[name],
    // false while the style or any tiles are still loading
    isStyleLoaded: () => false,
    getCanvas: () => ({ style: {} }),
    on: jest.fn((event, handler) => {
      if (event === 'load') loadHandlers.push(handler);
    }),
    remove: jest.fn(),
  };
  maplibregl.Map = function () {
    return map;
  };
  maplibregl.AttributionControl = function () {};

  const finishLoading = () => act(() => loadHandlers.forEach((handler) => handler()));
  return { map, sources, finishLoading };
};

test('an empty search result clears the markers left by the previous search', () => {
  const { map, sources, finishLoading } = mockMap();

  const { rerender } = render(<ProjectsMap mapResults={someProjects} setQuery={jest.fn()} />);
  finishLoading();
  expect(map.addSource).toHaveBeenCalledWith(
    'projects',
    expect.objectContaining({ data: someProjects }),
  );

  rerender(<ProjectsMap mapResults={noProjects} setQuery={jest.fn()} />);
  expect(sources.projects.data).toEqual(noProjects);
});

test('results that change while the map is loading leave only the latest ones', () => {
  const { map, sources, finishLoading } = mockMap();

  const { rerender } = render(<ProjectsMap mapResults={someProjects} setQuery={jest.fn()} />);
  rerender(<ProjectsMap mapResults={noProjects} setQuery={jest.fn()} />);
  expect(map.addSource).not.toHaveBeenCalled();

  finishLoading();
  expect(map.addSource).toHaveBeenCalledTimes(1);
  expect(sources.projects.data).toEqual(noProjects);
});

test('results that arrive after the map has loaded show while tiles are still loading', () => {
  const { sources, finishLoading } = mockMap();

  const { rerender } = render(<ProjectsMap mapResults={undefined} setQuery={jest.fn()} />);
  finishLoading();
  rerender(<ProjectsMap mapResults={someProjects} setQuery={jest.fn()} />);

  expect(sources.projects.data).toEqual(someProjects);
});
