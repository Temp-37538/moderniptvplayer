/**
 * Set by the stream routes on an error response: what the provider answered
 * and the network error code. They carry no secret, and the player reads them
 * on its own failed request.
 */
export const UPSTREAM_STATUS_HEADER = "X-Upstream-Status";
export const UPSTREAM_CODE_HEADER = "X-Upstream-Code";
