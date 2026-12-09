import toast from 'react-hot-toast';
import { FormattedMessage } from 'react-intl';

import messages from './messages';

// After a failed save, when the user revoked TM's access in OSM
export const showOsmAccessLost = (reconnect) =>
  toast.error(
    <span>
      <FormattedMessage {...messages.osmAccessLost} />{' '}
      <button className="hot-button link" onClick={reconnect}>
        <FormattedMessage {...messages.osmReconnect} />
      </button>
    </span>,
    { id: 'osm-access-lost', duration: Infinity },
  );
