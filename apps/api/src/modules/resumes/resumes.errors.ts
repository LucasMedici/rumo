import { AppError } from '../../shared/errors.js'

/** The profile has no experience: there is nothing to build a resume from. */
export class ProfileIncompleteError extends AppError {
  constructor() {
    super('Add at least one experience to the profile first', 422, 'PROFILE_INCOMPLETE')
  }
}

/** A resume for this job is being generated right now: a second one would be charged again. */
export class ResumeInProgressError extends AppError {
  constructor() {
    super('A resume for this job is already being generated', 409, 'RESUME_IN_PROGRESS')
  }
}
