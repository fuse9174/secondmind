export type HttpStatus = { code: number; name: string; note: string }

export const HTTP_STATUS: HttpStatus[] = [
  { code: 100, name: 'Continue', note: 'Send the request body; the headers were accepted.' },
  { code: 101, name: 'Switching Protocols', note: 'The server agrees to change protocol, for example to WebSocket.' },
  { code: 103, name: 'Early Hints', note: 'Preload hints sent before the final response.' },
  { code: 200, name: 'OK', note: 'The request worked.' },
  { code: 201, name: 'Created', note: 'A new resource exists; the Location header points to it.' },
  { code: 202, name: 'Accepted', note: 'Queued for later processing, not done yet.' },
  { code: 204, name: 'No Content', note: 'Worked, nothing to return. Common for DELETE.' },
  { code: 206, name: 'Partial Content', note: 'Part of the resource, answering a Range header.' },
  { code: 301, name: 'Moved Permanently', note: 'Use the new URL from now on; clients may change POST to GET.' },
  { code: 302, name: 'Found', note: 'Temporary redirect.' },
  { code: 304, name: 'Not Modified', note: 'The cached copy is still good.' },
  { code: 307, name: 'Temporary Redirect', note: 'Repeat the same method and body at the new URL.' },
  { code: 308, name: 'Permanent Redirect', note: 'Like 301 but the method must not change.' },
  { code: 400, name: 'Bad Request', note: 'The request is malformed or fails basic validation.' },
  { code: 401, name: 'Unauthorized', note: 'Not authenticated: missing or invalid credentials.' },
  { code: 403, name: 'Forbidden', note: 'Authenticated, but not allowed to do this.' },
  { code: 404, name: 'Not Found', note: 'No resource at this URL.' },
  { code: 405, name: 'Method Not Allowed', note: 'The URL exists but not for this method; see the Allow header.' },
  { code: 406, name: 'Not Acceptable', note: 'Cannot produce a response matching the Accept headers.' },
  { code: 408, name: 'Request Timeout', note: 'The client took too long to send the request.' },
  { code: 409, name: 'Conflict', note: 'Clashes with the current state, such as an edit conflict or duplicate.' },
  { code: 410, name: 'Gone', note: 'Removed on purpose and not coming back.' },
  { code: 413, name: 'Content Too Large', note: 'The request body is over the limit.' },
  { code: 415, name: 'Unsupported Media Type', note: 'The Content-Type is not accepted.' },
  { code: 418, name: "I'm a teapot", note: 'A joke code from RFC 2324.' },
  { code: 422, name: 'Unprocessable Content', note: 'Well-formed but fails business validation.' },
  { code: 429, name: 'Too Many Requests', note: 'Rate limited; check Retry-After.' },
  { code: 500, name: 'Internal Server Error', note: 'An unhandled error on the server.' },
  { code: 501, name: 'Not Implemented', note: 'The server does not support this method at all.' },
  { code: 502, name: 'Bad Gateway', note: 'A proxy got an invalid answer from the upstream server.' },
  { code: 503, name: 'Service Unavailable', note: 'Overloaded or down for maintenance; may send Retry-After.' },
  { code: 504, name: 'Gateway Timeout', note: 'A proxy timed out waiting for the upstream server.' },
]

/** Matches a code prefix ("40", "404") or any word in the name or note. */
export function searchStatus(q: string): HttpStatus[] {
  const s = q.trim().toLowerCase()
  if (!s) return HTTP_STATUS
  return HTTP_STATUS.filter((h) => (/^\d+$/.test(s) ? String(h.code).startsWith(s) : `${h.name} ${h.note}`.toLowerCase().includes(s)))
}
