import { marked } from 'marked';
import { useRef, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import MDEditor from '@uiw/react-md-editor';
import Tribute from 'tributejs';
import { FormattedMessage, useIntl } from 'react-intl';
import { useDropzone } from 'react-dropzone';

import 'tributejs/tribute.css';

import { useOnDrop, useUploadImage } from '../../hooks/UseUploadImage';
import { fetchLocalJSONAPI } from '../../network/genericJSONRequest';
import HashtagPaste from './hashtagPaste';
import FileRejections from './fileRejections';
import DropzoneUploadStatus from './uploadStatus';
import { DROPZONE_SETTINGS } from '../../config';
import { formatUserNamesToLink, markdownFromHtml } from '../../utils/htmlFromMarkdown';
import { iconConfig } from './editorIconConfig';
import messages from './messages';
import { CurrentUserAvatar } from '../user/avatar';
import * as safeStorage from '../../utils/safe_storage';

const maxFileSize = 1 * 1024 * 1024; // 1MB

const exitEmptyList = (event) => {
  const field = event.target;
  if (
    event.key !== 'Enter' ||
    event.defaultPrevented ||
    event.nativeEvent.isComposing ||
    event.shiftKey ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    field.tagName !== 'TEXTAREA' ||
    field.selectionStart !== field.selectionEnd
  )
    return;
  const cursor = field.selectionStart;
  const start = field.value.lastIndexOf('\n', cursor - 1) + 1;
  const nextNewline = field.value.indexOf('\n', cursor);
  const end = nextNewline === -1 ? field.value.length : nextNewline;
  if (cursor !== end || !/^[ \t]*(?:[-+*]|\d+[.)])[ \t]+$/.test(field.value.slice(start, end)))
    return;
  // Only intercept actual empty list items, not code or HTML.
  const tokens = marked.lexer(field.value.slice(0, cursor));
  const lastToken = tokens[tokens.length - 1];
  const lastItem = lastToken?.type === 'list' ? lastToken.items[lastToken.items.length - 1] : null;
  if (
    !lastItem ||
    lastItem.text.trim() ||
    lastItem.raw.trim() !== field.value.slice(start, end).trim()
  )
    return;
  // Leave Enter's default edit to the browser for input and undo.
  event.stopPropagation();
  field.setSelectionRange(start, end);
};

function CommentInputField({
  sessionkey,
  comment,
  setComment,
  contributors,
  enableHashtagPaste = false,
  isShowTabNavs = false,
  isShowFooter = false,
  enableContributorsHashtag = false,
  isShowUserPicture = false,
  placeholderMsg = messages.leaveAComment,
  markdownTextareaProps = {},
  enableMappersHashtag = false,
}: Object) {
  const token = useSelector((state) => state.auth.token);
  const textareaRef = useRef();
  const fileInputRef = useRef(null);
  const isBundle = useRef(false);
  const lastConvertedRef = useRef(null);
  const [isShowPreview, setIsShowPreview] = useState(false);
  const hasMounted = useRef(false);

  const appendImgToComment = (url) => setComment(`${comment}\n![image](${url})\n`);
  const [uploadError, uploading, onDrop] = useOnDrop(appendImgToComment);
  const { fileRejections, getRootProps, getInputProps } = useDropzone({
    onDrop,
    ...DROPZONE_SETTINGS,
  });
  const [fileuploadError, fileuploading, uploadImg] = useUploadImage();
  const [fileRejectionFromIconClick, setFileRejectionFromIconClick] = useState([]);

  const tribute = new Tribute({
    trigger: '@',
    values: async (query, cb) => {
      try {
        const sortedContriutors = contributors?.sort((a, b) =>
          a.localeCompare(b, undefined, { sensitivity: 'base' }),
        );

        if (!query) return cb(sortedContriutors.map((username) => ({ username })));

        // address trigger js allowSpaces=true issue
        // which triggers this function every keystroke
        const isUsernameAlreadyFetched = /^\[.*?\]\s/.test(query);
        if (isUsernameAlreadyFetched) return;

        const res = await fetchLocalJSONAPI(`users/queries/filter/${query}/`, token);
        cb(res.usernames.map((username) => ({ username })));
      } catch (e) {
        return [];
      }
    },
    lookup: 'username',
    fillAttr: 'username',
    selectTemplate: (item) => `@[${item.original.username}]`,
    itemClass: 'w-100 pv2 ph3 bg-tan hover-bg-blue-grey blue-grey hover-white pointer base-font',
    requireLeadingSpace: true,
    noMatchTemplate: null,
    allowSpaces: true,
    searchOpts: {
      skip: true,
    },
  });

  useEffect(() => {
    // Make sure the type of contributors is not an array until the attachment happens
    if (textareaRef.current.textarea && !isBundle.current && Array.isArray(contributors)) {
      isBundle.current = true;
      tribute.attach(textareaRef.current.textarea);
      textareaRef.current.textarea.addEventListener('tribute-replaced', (e) => {
        setComment(e.target.value);
      });
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textareaRef.current, contributors]);

  const handleImagePick = async (event) => {
    const file = await event.target.files[0];
    if (file.size > maxFileSize) {
      setFileRejectionFromIconClick([
        {
          file: { path: file.name },
          errors: [
            {
              code: 'file-too-large',
              message: 'File is larger than 1MB',
            },
          ],
        },
      ]);
      return;
    }
    await uploadImg(event.target.files[0], appendImgToComment, token);
  };

  // clear the error message while input value on comment value update
  useEffect(() => {
    if (!fileRejectionFromIconClick.length) return;

    if (fileInputRef.current) {
      fileInputRef.current.value = null;
    }
    setFileRejectionFromIconClick([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comment]);

  const decorateFileRejections = (fileRejections) => {
    return fileRejections.map(({ file, errors }) => {
      const messages = errors.map((error) => {
        if (error.code === 'file-too-large')
          return { message: ' is too large. Maximum size allowed is 1MB.' };
        return error.message;
      });
      return { file, errors: messages };
    });
  };

  useEffect(() => {
    if (!sessionkey) return;
    const saved = safeStorage.getItem(sessionkey);
    if (saved) {
      setComment(saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionkey]);

  useEffect(() => {
    if (!sessionkey) return;
    if (comment) {
      safeStorage.setItem(sessionkey, comment);
    } else if (hasMounted.current) {
      // Only purge after mount — avoids deleting the saved draft before
      // the restore effect above has had a chance to apply it.
      safeStorage.removeItem(sessionkey);
    }
  }, [comment, sessionkey]);

  // Mark component as mounted after all initial effects run
  useEffect(() => {
    hasMounted.current = true;
  }, []);

  useEffect(() => {
    if (
      comment &&
      comment !== lastConvertedRef.current &&
      /<\/?(?:p|div|h[1-6]|ul|ol|li|br|strong|em|a|table|thead|tbody|tr|th|td|blockquote|pre|code|span)[\s>]/i.test(comment) &&
      document.activeElement !== textareaRef.current?.textarea
    ) {
      const converted = markdownFromHtml(comment);
      if (converted !== comment) {
        lastConvertedRef.current = converted;
        setComment(converted);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comment]);

  return (
    <div {...getRootProps()}>
      {isShowTabNavs && (
        <div className={`flex items-center gap-1 ${isShowUserPicture ? 'mb3' : ''}`}>
          {isShowUserPicture && <CurrentUserAvatar className="w3 h3" />}
          <div className="pv3-ns ph3 ph3-m bg-grey-light dib">
            <span
              role="button"
              className={`pointer db dib-ns pb1 bb bw1 ${
                !isShowPreview ? 'b--blue-dark' : 'b--grey-light'
              }`}
              onClick={() => setIsShowPreview(false)}
            >
              <FormattedMessage {...messages.write} />
            </span>
            <span
              role="button"
              className={`pointer ml3 db dib-ns pb1 bb bw1 ${
                isShowPreview ? 'b--blue-dark' : 'b--grey-light'
              }`}
              onClick={() => setIsShowPreview(true)}
            >
              <FormattedMessage {...messages.preview} />
            </span>
          </div>
        </div>
      )}
      {/* <div className={`${isShowPreview ? 'dn' : ''} bg-white`} data-color-mode="light"> */}
      {/* <MDEditor
          ref={textareaRef}
          preview="edit"
          commands={Object.keys(iconConfig).map((key) => iconConfig[key])}
          extraCommands={[]}
          height={200}
          value={comment}
          onChange={setComment}
          textareaProps={{
            ...getInputProps(),
            spellCheck: 'true',
            placeholder: useIntl().formatMessage(placeholderMsg),
            ...markdownTextareaProps,
          }}
          defaultTabEnable
        /> */}

      <div className={`bg-white`} data-color-mode="light">
        {/* <div className={`${isShowPreview ? 'dn' : ''} bg-white`} data-color-mode="light">*/}

        <div className={`${isShowPreview && comment ? '' : 'dn'}`}>
          <MDEditor
            preview={'preview'}
            commands={Object.keys(iconConfig).map((key) => iconConfig[key])}
            extraCommands={[]}
            height={200}
            value={formatUserNamesToLink(comment)}
            onChange={setComment}
            textareaProps={{
              ...getInputProps(),
              spellCheck: 'true',
              placeholder: useIntl().formatMessage(placeholderMsg),
              ...markdownTextareaProps,
            }}
            defaultTabEnable
          />
        </div>

        {isShowPreview && !comment && (
          <div className="db ba ph3" style={{ minHeight: 200, borderColor: '#F0EEEE' }}>
            <span className="db mt3">
              <FormattedMessage {...messages.nothingToPreview} />
            </span>
          </div>
        )}

        <div className={`${isShowPreview ? 'dn' : ''}`} onKeyDownCapture={exitEmptyList}>
          <MDEditor
            ref={textareaRef}
            preview={'edit'}
            commands={Object.keys(iconConfig).map((key) => iconConfig[key])}
            extraCommands={[]}
            height={200}
            value={comment}
            onChange={setComment}
            textareaProps={{
              ...getInputProps(),
              spellCheck: 'true',
              placeholder: useIntl().formatMessage(placeholderMsg),
              ...markdownTextareaProps,
            }}
            defaultTabEnable
          />
        </div>

        <input
          ref={fileInputRef}
          type="file"
          id="image_picker"
          className="dn"
          accept="image/*"
          onChange={handleImagePick}
        />
        {isShowFooter && (
          <div className="dn flex-ns justify-between ba bt-0 w-100 ph2 pv1 relative b--blue-grey textareaDetail">
            <span className="f7 lh-copy gray">
              <FormattedMessage {...messages.attachImage} />
            </span>
            <span className="f7 lh-copy gray">
              <FormattedMessage {...messages.markdownSupported} />
            </span>
          </div>
        )}
      </div>
      {/* {isShowPreview && (
        <div className="db ba ph3" style={{ minHeight: 200, borderColor: '#F0EEEE' }}>
          {comment && (
            <div
              style={{ wordWrap: 'break-word' }}
              className="blue-grey f5 lh-title markdown-content"
              dangerouslySetInnerHTML={htmlFromMarkdown(formatUserNamesToLink(comment))}
            />
          )}
          {!comment && (
            <span className="db mt3">
              <FormattedMessage {...messages.nothingToPreview} />
            </span>
          )}
        </div>
      )} */}

      {enableHashtagPaste && !isShowPreview && (
        <span className="db blue-grey f6 pt2">
          <HashtagPaste text={comment} setFn={setComment} hashtag="#managers" />
          <span>, </span>
          <HashtagPaste text={comment} setFn={setComment} hashtag="#author" />
          {enableContributorsHashtag && (
            <>
              <span>, </span>
              <HashtagPaste text={comment} setFn={setComment} hashtag="#contributors" />
            </>
          )}
          {enableMappersHashtag && (
            <>
              <span>, </span>
              <HashtagPaste text={comment} setFn={setComment} hashtag="#mappers" />
            </>
          )}
        </span>
      )}
      <DropzoneUploadStatus
        uploading={uploading || fileuploading}
        uploadError={uploadError || fileuploadError}
      />
      <FileRejections
        files={decorateFileRejections([...fileRejections, ...fileRejectionFromIconClick])}
      />
    </div>
  );
}

export default CommentInputField;
