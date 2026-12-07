/* There is no server yet, so the one admin account is named here and nowhere else: a username on this list sees
   the control panel in the side column, everyone else never sees the row. When accounts move to the server this
   reads the role it sends instead of a local list. */
const ADMIN_USERNAMES = ['mostafa'];

/* The panel is open for preview while there is no server: every signed-in account sees the door and can walk in.
   Set this back to false to return to the narrow list above, and the list is the only thing to edit. */
const OPEN_TO_EVERY_ACCOUNT = true;

export const isAdmin = (username: string) =>
  OPEN_TO_EVERY_ACCOUNT || ADMIN_USERNAMES.includes((username || '').trim().toLowerCase());
