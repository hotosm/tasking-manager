import { NumberParam, useQueryParam } from 'use-query-params';

import { OEGMissingList } from '../components/oeg/missingList';
import { useFetch } from '../hooks/UseFetch';
import { useSetTitleTag } from '../hooks/UseMetaTags';

// Admins: published projects with no Organised Editing Guidelines answer
export function OEGMissingProjects() {
  useSetTitleTag('Organised editing');
  const [page, setPage] = useQueryParam('page', NumberParam);
  const [error, loading, data] = useFetch(`projects/queries/oeg-missing/?page=${page || 1}`);

  return (
    <OEGMissingList
      data={data}
      loading={loading}
      error={error}
      onPageChange={(newPage) => setPage(newPage)}
    />
  );
}
