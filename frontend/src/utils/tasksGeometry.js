import { featureCollection, point } from '@turf/helpers';
import area from '@turf/area';
import bbox from '@turf/bbox';
import centroid from '@turf/centroid';
import { viewport } from '@placemarkio/geo-viewport';

export function getCentroidAndZoomFromSelectedTasks(tasks, selectedTaskIds, windowSize) {
  return viewport(getSelectedTasksBBox(tasks, selectedTaskIds), windowSize);
}

export function getSelectedTasksBBox(tasks, selectedTaskIds) {
  const selectedTasksGeom = selectedTaskIds
    ? featureCollection(
        tasks.features.filter((task) => selectedTaskIds.includes(task.properties.taskId)),
      )
    : tasks;
  return bbox(selectedTasksGeom);
}

// Point labels ("#20") so validators can tell several locked tasks apart in iD.
// Returns null for a single task, where the sidebar already names it.
export function getTaskNumberLabels(tasks, selectedTaskIds) {
  if (!tasks?.features || !selectedTaskIds || selectedTaskIds.length < 2) return null;
  const labels = tasks.features
    .filter((task) => selectedTaskIds.includes(task.properties?.taskId) && task.geometry)
    .flatMap((task) => {
      const { type, coordinates } = task.geometry;
      // Plain geometries, not turf polygon(), which throws on a malformed ring.
      const parts = (type === 'MultiPolygon' ? coordinates : [coordinates]).map((rings) => ({
        type: 'Polygon',
        coordinates: rings,
      }));
      try {
        const largest = parts.reduce((a, b) => (area(b) > area(a) ? b : a));
        return [
          point(centroid(largest).geometry.coordinates, { name: `#${task.properties.taskId}` }),
        ];
      } catch {
        // Ignored on purpose: a label is cosmetic, so a task turf can't place (e.g. empty
        // coordinates) goes unlabelled instead of crashing the editor page.
        return [];
      }
    });
  return featureCollection(labels);
}
