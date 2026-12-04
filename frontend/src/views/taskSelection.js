import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useParams, useLocation } from 'react-router-dom';

import { TaskSelection } from '../components/taskSelection';
import { NotFound } from './notFound';
import { useProjectSummaryQuery, useProjectQuery } from '../api/projects';
import { Preloader } from '../components/preloader';
import PrivateProjectError from '../components/projectDetail/privateProjectError';

// Read-only for visitors who are not logged in, so anyone reviewing an organised
// editing activity can see its tasks and contributors (mapping still needs a login)
const publicRoutes = ['/instructions', '/tasks', '/contributions'];

export function SelectTask() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const token = useSelector((state) => state.auth.token);
  const {
    data: projectSummaryData,
    error: projectSummaryError,
    status: projectSummaryStatus,
  } = useProjectSummaryQuery(id, {
    useErrorBoundary: (error) => error.response.status !== 403,
    enabled: !!token,
  });
  const {
    data: projectData,
    error: projectError,
    status: projectStatus,
  } = useProjectQuery(id, {
    enabled: !token,
  });

  useEffect(() => {
    const isPublicRoute = publicRoutes.some((url) => pathname.includes(url));
    if (!isPublicRoute && !token) {
      navigate('/login');
    }
  }, [navigate, token, pathname]);

  const status = token ? projectSummaryStatus : projectStatus;
  const error = token ? projectSummaryError : projectError;

  if (status === 'loading') {
    return <Preloader />;
  }

  if (status === 'error') {
    return (
      <>
        {error.response.data.SubCode === 'PrivateProject' ? (
          <PrivateProjectError />
        ) : (
          <NotFound projectId={id} />
        )}
      </>
    );
  }

  const project = token ? projectSummaryData : projectData?.data;

  return <TaskSelection project={project} />;
}
