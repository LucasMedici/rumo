import { AppError } from '../../shared/errors.js'

/** The profile has no experience: there is nothing to build a resume from. */
export class ProfileIncompleteError extends AppError {
  constructor() {
    super('Add at least one experience to the profile first', 422, 'PROFILE_INCOMPLETE')
  }
}
