import { AppError } from '../../shared/errors.js'

/** The server has no AI_KEYS_ENCRYPTION_KEY: keys can't be saved or read. */
export class AiNotConfiguredError extends AppError {
  constructor() {
    super('AI connections are not configured on this server', 503, 'AI_NOT_CONFIGURED')
  }
}

/** The platform refused the key (wrong, revoked or without permission). */
export class AiKeyRejectedError extends AppError {
  constructor(platform: string) {
    super(`${platform} rejected the API key`, 422, 'AI_KEY_REJECTED')
  }
}

/** The platform didn't answer as expected (down, slow or a changed response). */
export class AiProviderUnavailableError extends AppError {
  constructor(platform: string, options?: ErrorOptions) {
    super(`${platform} is not available right now`, 502, 'AI_PROVIDER_UNAVAILABLE')
    if (options?.cause) this.cause = options.cause
  }
}

/** The chosen model is not among the ones the key can use. */
export class AiModelUnavailableError extends AppError {
  constructor(model: string) {
    super(`The model ${model} is not available for this key`, 400, 'AI_MODEL_UNAVAILABLE')
  }
}

/** The user has no AI key connected. */
export class AiNotConnectedError extends AppError {
  constructor() {
    super('Connect an AI API key in Settings first', 409, 'AI_NOT_CONNECTED')
  }
}

/** The key is connected but no model was chosen (Rumo never picks one). */
export class AiModelNotSelectedError extends AppError {
  constructor() {
    super('Choose a model for the resumes in Settings first', 409, 'AI_MODEL_NOT_SELECTED')
  }
}

/** The platform account has no credits left. */
export class AiQuotaExceededError extends AppError {
  constructor(platform: string) {
    super(`The ${platform} account has no credits left`, 402, 'AI_QUOTA_EXCEEDED')
  }
}

/** The platform answered, but not with what was asked (cut short, refused or malformed). */
export class AiInvalidOutputError extends AppError {
  constructor(reason: string) {
    super(`The AI answer could not be used: ${reason}`, 502, 'AI_INVALID_OUTPUT')
  }
}
