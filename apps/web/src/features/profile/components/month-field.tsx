import { FormField } from '@/components/form/form-field'

type Props = {
  name: string
  label: string
  defaultValue?: string | null | undefined
  errors?: string[] | undefined
  disabled?: boolean
  markRequired?: boolean
}

/** Month and year ("2024-03"), the format of the profile's dates. */
export function MonthField({ name, label, defaultValue, errors, disabled, markRequired }: Props) {
  return (
    <FormField
      name={name}
      label={label}
      type="month"
      // Browsers without a month picker show a text box: the placeholder says the format.
      placeholder="AAAA-MM"
      defaultValue={defaultValue ?? ''}
      errors={errors}
      disabled={disabled}
      markRequired={markRequired}
    />
  )
}
