import { featureCollection, point, polygon } from '@turf/helpers';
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
    .map((task) => {
      const { type, coordinates } = task.geometry;
      const parts = (type === 'MultiPolygon' ? coordinates : [coordinates]).map((rings) =>
        polygon(rings),
      );
      const largest = parts.reduce((a, b) => (area(b) > area(a) ? b : a));
      return point(centroid(largest).geometry.coordinates, { name: `#${task.properties.taskId}` });
    });
  return featureCollection(labels);
}
