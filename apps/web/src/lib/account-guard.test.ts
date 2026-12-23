import { describe, expect, it } from 'vitest'
import { createAccountGuard } from './account-guard'

describe('createAccountGuard', () => {
  it('accepts every request of the account the page was loaded for', () => {
    const guard = createAccountGuard()
    expect(guard.accepts('user-a')).toBe(true)
    expect(guard.accepts('user-a')).toBe(true)
  })

  it('refuses another account, again and again, until the page reloads', () => {
    const guard = createAccountGuard()
    guard.accepts('user-a')
    expect(guard.accepts('user-b')).toBe(false)
    expect(guard.accepts('user-b')).toBe(false)
    // A reload starts over.
    expect(createAccountGuard().accepts('user-b')).toBe(true)
  })
})
