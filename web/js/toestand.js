// Portfolio stand-in, not original source: only the session fields that rechten.js reads.
// In the application this module holds the planner's full client state.
export const T = {
  WIE: "", // display name of the signed-in user
  ACCOUNT: null, // { id, ... }
  RECHTEN: [], // permissions from the user's profile
  RECHTENREGELS: null, // decision rules supplied by the server
};
