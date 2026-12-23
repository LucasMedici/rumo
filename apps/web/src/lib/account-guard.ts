/**
 * Remembers whose data this page load is showing. The session lives in cookies shared by every
 * tab, so the account can change under an open page (signed in again, in this or another tab):
 * a form still filled with the previous person's data would then be saved on the new account.
 */
export function createAccountGuard() {
  let owner: string | null = null
  return {
    /** False when the page was loaded for someone else (and stays false until it reloads). */
    accepts(userId: string): boolean {
      owner ??= userId
      return owner === userId
    },
  }
}
