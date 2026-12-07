/* There is no server yet, so the one admin account is named here and nowhere else: a username on this list sees
   the control panel in the side column, everyone else never sees the row. When accounts move to the server this
   reads the role it sends instead of a local list. */
const ADMIN_USERNAMES = ['mostafa'];

export const isAdmin = (username: string) => ADMIN_USERNAMES.includes((username || '').trim().toLowerCase());
