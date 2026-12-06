import { z } from 'zod'

// ─── Enumerations (labels for the UI live in the web app) ────────────────────────────────

export const workModes = ['remote', 'hybrid', 'onsite'] as const
export const seniorities = [
  'intern',
  'junior',
  'mid',
  'senior',
  'staff',
  'principal',
  'lead',
  'manager',
] as const
export const employmentTypes = [
  'full_time',
  'part_time',
  'contract',
  'internship',
  'temporary',
  'freelance',
] as const
export const salaryPeriods = ['hour', 'day', 'month', 'year'] as const
export const jobStatuses = ['open', 'closed'] as const
/** Where the user is with a job in their list (order = the usual path of an application). */
export const applicationStatuses = [
  'saved',
  'applied',
  'interviewing',
  'offer',
  'rejected',
  'withdrawn',
] as const

export const workModeSchema = z.enum(workModes)
export const senioritySchema = z.enum(seniorities)
export const employmentTypeSchema = z.enum(employmentTypes)
export const salaryPeriodSchema = z.enum(salaryPeriods)
export const jobStatusSchema = z.enum(jobStatuses)
export const applicationStatusSchema = z.enum(applicationStatuses)
export type ApplicationStatus = z.infer<typeof applicationStatusSchema>

export type WorkMode = z.infer<typeof workModeSchema>
export type Seniority = z.infer<typeof senioritySchema>
export type EmploymentType = z.infer<typeof employmentTypeSchema>
export type SalaryPeriod = z.infer<typeof salaryPeriodSchema>

/** Where the job is: in Brazil (on-site, hybrid or remote) or remote abroad accepting Brazil. */
export const searchLocations = ['brazil', 'remote_international'] as const
export type SearchLocation = (typeof searchLocations)[number]
