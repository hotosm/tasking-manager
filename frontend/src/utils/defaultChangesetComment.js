import { TM_DEFAULT_CHANGESET_COMMENT } from '../config';

export const VALIDATION_HASHTAG = '#validation';

export const retrieveDefaultChangesetComment = (changesetComment, projectId) => {
  const regex = new RegExp(`${TM_DEFAULT_CHANGESET_COMMENT}-${projectId}`);
  return changesetComment.split(' ').filter((c) => c.match(regex) !== null);
};

// Changesets uploaded while validating get an extra hashtag, so they can be told apart
// from the ones uploaded while mapping.
export const getChangesetCommentForAction = (changesetComment, action) => {
  if (action !== 'VALIDATION') return changesetComment;
  const terms = (changesetComment || '').split(/\s+/).filter((term) => term);
  if (terms.includes(VALIDATION_HASHTAG)) return changesetComment;
  return [...terms, VALIDATION_HASHTAG].join(' ');
};
