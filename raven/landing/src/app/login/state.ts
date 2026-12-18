/* The form's action state lives here rather than next to the action itself.
 *
 * A `'use server'` file may export async functions and nothing else. Exporting
 * this object from `actions.ts` type-checked and built cleanly, then failed at
 * request time with `A "use server" file can only export async functions, found
 * object.` - the login form simply stopped working. Build-green proved nothing;
 * the end-to-end test is what caught it. */

export type LoginState = {
  error: string | null;
  /* Returned so a failed attempt can put the address back in the field. The
   * password is never returned and never echoed. */
  email: string;
};

export const EMPTY_LOGIN_STATE: LoginState = { error: null, email: '' };
