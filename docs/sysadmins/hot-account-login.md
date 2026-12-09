# HOT account login

Tasking Manager can use the HOT account (login.hotosm.org) next to the OSM login. It's off by default.
With it on, users can log in with their HOT account or with OSM like before. A HOT account is linked
to one OSM account, and that OSM account is the TM user.

The login app and the TM API must be under the same domain (e.g. `hotosm.org`), because the API reads
the `hanko` cookie that login.hotosm.org sets.

## Backend

| Variable | Required | Description |
| -------- | -------- | ----------- |
| `TM_AUTH_PROVIDER` | yes | `hanko` turns it on. Default: `legacy` (OSM login only) |
| `LOGIN_URL` | yes | Login app, e.g. `https://login.hotosm.org`. TM sends users there to log in |
| `HANKO_API_URL` | yes | Hanko API, e.g. `https://login.hotosm.org`. Read by `hotosm-auth` |
| `COOKIE_SECRET` | yes | Read by `hotosm-auth`. Same value as the other HOT apps |
| `JWT_ISSUER` | no | Read by `hotosm-auth`. Default: `auto` |
| `TM_AUTH_COOKIE_ORIGINS` | no | Origins where the `hanko` cookie is accepted, comma separated. Default: `TM_APP_BASE_URL` |
| `EXTRA_CORS_ORIGINS` | yes | See [Security](#security) |
| `TM_OSM_CONNECT_REDIRECT_URI` | no | Where OSM sends the user back after connecting the account. Default: `TM_APP_API_URL` + `/v2/system/authentication/osm/callback/` |
| `LOGIN_BACKEND_URL`, `LOGIN_INTERNAL_API_KEY` | no | To accept API tokens created in the login app |
| `ADMIN_EMAILS` | no | Login app admins that can edit the HOT account → TM user links. See [Admin](#admin) |

`TM_OSM_CONNECT_REDIRECT_URI` must be added to the redirect URIs of TM's OSM OAuth app (the one of
`TM_CLIENT_ID`).

The migration `9d2e4b7c1a35` creates the `hanko_user_mappings` table, with the links between HOT
accounts and TM users.

## Frontend

These are set at build time:

| Variable | Description |
| -------- | ----------- |
| `TM_AUTH_PROVIDER` | Same value as the backend |
| `TM_HANKO_URL` | Login app. Default: `https://login.hotosm.org` |
| `TM_PORTAL_URL` | HOT Portal, linked after the accounts are linked. Default: the login URL with `portal.` instead of `login.` |

## Login app

TM must be added in the login app as an allowed app (CORS, Hanko CORS and the onboarding for
`tasking-manager`). See hotosm/login#64.

## Security

With `hanko`, the API also accepts the `hanko` cookie, not only the `Authorization` header. Browsers
send cookies by themselves, so:

* The cookie is only accepted on requests from `TM_AUTH_COOKIE_ORIGINS`. Writes without `Origin` are
  rejected. The routes that clear TM's cookies (logout, cancel a link) only work from these origins
  too.
* Set `EXTRA_CORS_ORIGINS` to the TM frontend URL. If it's not set, CORS allows any origin with
  credentials (see [CORS](cors.md)), and the origin check is the only protection left.
  It's a JSON list, e.g. `["https://tasks.hotosm.org"]`: with a plain URL the backend doesn't start.

## OSM token

For iD and Rapid, TM keeps the user's OSM token in an encrypted cookie of the browser
(`tm_osm_token`). It's not saved in the database.

* The cookie is encrypted with a key made from `TM_SECRET`. If `TM_SECRET` changes, users have to
  connect their OSM account again.
* If the user removes TM's access in OSM, TM asks to connect the account again on the next failed
  save.

## Admin

The login app's admin panel manages the HOT account → TM user links through `/api/admin/mappings`
(outside `/api/v2`). Only users with their email in `ADMIN_EMAILS` can use it.
These admins can link any HOT account to any TM user, so keep the list short.

## API tokens

Users with a HOT account create API tokens in the login app and send them as
`Authorization: Bearer <token>`. TM caches them for 60 seconds, so a revoked token can keep
working for up to one minute.

The legacy `Authorization: Token ...` keeps working the same.
