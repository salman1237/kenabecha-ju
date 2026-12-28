/** Which parts of the frame a page gets. The rest of the frame is the same everywhere. */

/** Pages with a side menu of their own: full width, no search in the header and no footer. */
export const isWorkspace = (path: string) =>
  /^\/(dashboard|admin|inbox|shops\/(dashboard|invites))(\/|$)/.test(path);

/** An open chat. On a phone it takes the whole screen and brings its own header. */
export const isOpenChat = (path: string) => /^\/inbox\/[^/]+$/.test(path);

/** The admin panel. It brings its own menu and its own way back to the site. */
export const isAdmin = (path: string) => /^\/admin(\/|$)/.test(path);

/** Pages for signing in and for filling in a form: no search, nothing that pulls people away. */
export const isForm = (path: string) =>
  /^\/(login|signup|verify-email|forgot-password|reset-password|complete-profile|listings\/new|listings\/[^/]+\/edit)$/.test(path);

/** Signing in and what belongs to it. These pages fill the screen and bring their own small header. */
export const isAuth = (path: string) =>
  /^\/(login|signup|verify-email|forgot-password|reset-password|complete-profile)$/.test(path);

/** The page of one item. On a phone it brings its own bar, with the price and the way to the seller. */
export const isListing = (path: string) => /^\/listings\/(?!new$)[^/]+$/.test(path);
