'use server';

import { AuthError } from 'next-auth';
import { signIn } from '@/auth';
import { LOGIN } from '@/content';
import { safeNext } from '@/lib/next-param';
import type { LoginState } from './state';

/* This file exports exactly one thing, and it is an async function. A
 * `'use server'` file may export nothing else - see the note in `state.ts`,
 * which is where the state shape and its initial value had to move.
 *
 * On success `signIn` throws the framework's redirect, which is not an AuthError
 * and so is rethrown untouched. Only a real authentication failure is turned
 * into a message, and the message does not say which half was wrong. */
export async function authenticate(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get('email') ?? '');
  const password = String(formData.get('password') ?? '');
  const next = safeNext(formData.get('next'));

  try {
    await signIn('credentials', { email, password, redirectTo: next });
  } catch (error) {
    if (error instanceof AuthError) {
      const message =
        error.type === 'CredentialsSignin' ? LOGIN.errorCredentials : LOGIN.errorGeneric;
      return { error: message, email };
    }
    throw error;
  }
  return { error: null, email };
}
