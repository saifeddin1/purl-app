/** Every page of the app. The server uses it to answer 404 for the rest, the app to show the lost cat. */
export const isPage = (path: string) => /^\/((today|month|scarves|goals|shop|together|settings|admin|login|signup|report)|(gift|join)\/[^/]+)?\/?$/.test(path) || path === '/index.html'
