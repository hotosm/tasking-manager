import {
  getChangesetCommentForAction,
  retrieveDefaultChangesetComment,
} from '../defaultChangesetComment';
import { TM_DEFAULT_CHANGESET_COMMENT } from '../../config';

describe('retrieveDefaultChangesetComment', () => {
  // defaultChangesetComment structure: organisation-project-projectId
  it('returns the default comment included in the changeset comment', () => {
    let changesetComment = `#volunteers ${TM_DEFAULT_CHANGESET_COMMENT}-1000 #builldings`;
    expect(retrieveDefaultChangesetComment(changesetComment, 1000)).toEqual([
      `${TM_DEFAULT_CHANGESET_COMMENT}-1000`,
    ]);
  });

  it('returns an empty array for changeset comment without the default comment ', () => {
    let changesetComment = '#volunteers #builldings';
    expect(retrieveDefaultChangesetComment(changesetComment, 1000)).toEqual([]);
  });
});

describe('getChangesetCommentForAction', () => {
  const changesetComment = `${TM_DEFAULT_CHANGESET_COMMENT}-1000 #buildings`;

  it('adds the validation hashtag when validating', () => {
    expect(getChangesetCommentForAction(changesetComment, 'VALIDATION')).toBe(
      `${changesetComment} #validation`,
    );
  });

  it('does not change the comment when mapping', () => {
    expect(getChangesetCommentForAction(changesetComment, 'MAPPING')).toBe(changesetComment);
    expect(getChangesetCommentForAction(undefined, 'MAPPING')).toBeUndefined();
  });

  it('does not repeat the hashtag if the project already uses it', () => {
    const comment = `#validation ${changesetComment}`;
    expect(getChangesetCommentForAction(comment, 'VALIDATION')).toBe(comment);
  });

  it('adds the hashtag if the project only has a longer one starting with the same text', () => {
    expect(getChangesetCommentForAction('#validation-team', 'VALIDATION')).toBe(
      '#validation-team #validation',
    );
  });

  it('returns only the hashtag when validating a project without comment', () => {
    expect(getChangesetCommentForAction('', 'VALIDATION')).toBe('#validation');
    expect(getChangesetCommentForAction(undefined, 'VALIDATION')).toBe('#validation');
  });
});
