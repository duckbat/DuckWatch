/** Our own copy of a catalog photo: smaller, and readable from a canvas, which the image hosts do not allow. */
export const photoCopy = (src: string) => `/api/photo?${new URLSearchParams({ url: src })}`;
