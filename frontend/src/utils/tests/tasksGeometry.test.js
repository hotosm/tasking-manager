import { getCentroidAndZoomFromSelectedTasks, getTaskNumberLabels } from '../tasksGeometry';
import tasksGeojson from './snippets/tasksGeometry';

it('test if centroid and zoom level of multiple selected tasks are correct', () => {
  expect(getCentroidAndZoomFromSelectedTasks(tasksGeojson, [1, 2], [1920, 1080])).toStrictEqual({
    center: [120.25684252381325, -9.663953601017921],
    zoom: 16,
  });
});

it('test if centroid and zoom level of unique selected tasks are correct', () => {
  expect(getCentroidAndZoomFromSelectedTasks(tasksGeojson, [1], [1920, 1080])).toStrictEqual({
    center: [120.25684252381325, -9.667728099009187],
    zoom: 17,
  });
});

it('test if centroid and zoom level of entire tasks geojson are correct', () => {
  expect(getCentroidAndZoomFromSelectedTasks(tasksGeojson, null, [1920, 1080])).toStrictEqual({
    center: [120.26832908391953, -9.656404478023122],
    zoom: 15,
  });
});

describe('getTaskNumberLabels', () => {
  const square = (x, y, taskId) => ({
    type: 'Feature',
    properties: { taskId },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [x, y],
          [x + 2, y],
          [x + 2, y + 2],
          [x, y + 2],
          [x, y],
        ],
      ],
    },
  });
  const tasks = { type: 'FeatureCollection', features: [square(0, 0, 20), square(10, 10, 146)] };

  it('returns one label point per task at the centre of its boundary', () => {
    expect(getTaskNumberLabels(tasks, [20, 146])).toStrictEqual({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { name: '#20' },
          geometry: { type: 'Point', coordinates: [1, 1] },
        },
        {
          type: 'Feature',
          properties: { name: '#146' },
          geometry: { type: 'Point', coordinates: [11, 11] },
        },
      ],
    });
  });

  it('returns no labels when only one task is selected', () => {
    expect(getTaskNumberLabels(tasks, [20])).toBeNull();
  });

  it('returns no labels without task geometries or selected tasks', () => {
    expect(getTaskNumberLabels(undefined, [20, 146])).toBeNull();
    expect(getTaskNumberLabels(tasks, undefined)).toBeNull();
  });

  it('skips selected tasks missing from the geometries', () => {
    expect(getTaskNumberLabels(tasks, [20, 999]).features).toHaveLength(1);
  });

  it('places the label in the largest part of a multi-part task', () => {
    const multiPart = {
      type: 'Feature',
      properties: { taskId: 7 },
      geometry: {
        type: 'MultiPolygon',
        coordinates: [
          square(50, 50).geometry.coordinates,
          [
            [
              [0, 0],
              [8, 0],
              [8, 8],
              [0, 8],
              [0, 0],
            ],
          ],
        ],
      },
    };
    const labels = getTaskNumberLabels(
      { type: 'FeatureCollection', features: [multiPart, square(20, 20, 8)] },
      [7, 8],
    );
    expect(labels.features[0].geometry.coordinates).toStrictEqual([4, 4]);
  });

  it('does not throw on a task with an unclosed ring', () => {
    const unclosed = square(30, 30, 9);
    unclosed.geometry.coordinates[0].pop();
    const labels = getTaskNumberLabels(
      { type: 'FeatureCollection', features: [unclosed, square(0, 0, 20)] },
      [9, 20],
    );
    expect(labels.features.map((f) => f.properties.name)).toStrictEqual(['#9', '#20']);
  });

  it('skips tasks whose geometry has no coordinates instead of throwing', () => {
    const empty = (taskId, geometry) => ({ type: 'Feature', properties: { taskId }, geometry });
    const labels = getTaskNumberLabels(
      {
        type: 'FeatureCollection',
        features: [
          empty(1, { type: 'MultiPolygon', coordinates: [] }),
          empty(2, { type: 'Polygon', coordinates: [] }),
          empty(3, { type: 'Polygon', coordinates: [[]] }),
          square(0, 0, 20),
        ],
      },
      [1, 2, 3, 20],
    );
    expect(labels.features.map((f) => f.properties.name)).toStrictEqual(['#20']);
  });

  it('works with the task geometries returned by the API', () => {
    const labels = getTaskNumberLabels(tasksGeojson, [1, 2]);
    expect(labels.features.map((f) => f.properties.name)).toStrictEqual(['#1', '#2']);
  });
});
