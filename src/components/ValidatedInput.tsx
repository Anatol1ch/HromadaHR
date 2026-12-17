import { useId, useState, useRef, useEffect, useCallback, type InputHTMLAttributes, type TextareaHTMLAttributes, type FocusEventHandler, type ChangeEventHandler, type FormEventHandler } from 'react'

type FieldEvents<T> = { onBlur?: FocusEventHandler<T>; onChange?: ChangeEventHandler<T>; onInvalid?: FormEventHandler<T> }

/** Presents native constraints consistently; domain validation stays with the form. */
function useNativeFieldValidation<T extends HTMLInputElement | HTMLTextAreaElement>(events: FieldEvents<T>, value: unknown) {
  const id = useId()
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState('')
  const ref = useRef<T>(null)
  const validate = useCallback((element: T) => {
    const validity = element.validity
    const message = validity.valid ? ''
      : validity.valueMissing ? 'Заповніть обов’язкове поле.'
      : validity.tooShort ? `Введіть не менше ніж ${element.minLength} символів.`
      : validity.tooLong ? `Введіть не більше ніж ${element.maxLength} символів.`
      : validity.typeMismatch ? 'Перевірте формат введеного значення.'
      : validity.patternMismatch ? 'Перевірте формат поля.'
      : validity.rangeUnderflow ? `Значення має бути не меншим за ${element.getAttribute('min')}.`
      : validity.rangeOverflow ? `Значення має бути не більшим за ${element.getAttribute('max')}.`
      : validity.stepMismatch ? 'Введіть значення у допустимому форматі.'
      : validity.badInput ? 'Перевірте введене значення.'
      : 'Перевірте значення поля.'
    setError(message)
  }, [])
  useEffect(() => { if (touched && ref.current) validate(ref.current) }, [value, touched, validate])
  const handlers: Required<FieldEvents<T>> = {
    onBlur: event => { setTouched(true); validate(event.currentTarget); events.onBlur?.(event) },
    onChange: event => { if (touched) validate(event.currentTarget); events.onChange?.(event) },
    onInvalid: event => { event.preventDefault(); setTouched(true); validate(event.currentTarget); events.onInvalid?.(event) },
  }
  return { id, error, handlers, ref }
}

export default function ValidatedInput({ onBlur, onChange, onInvalid, 'aria-describedby': describedBy, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const { id, error, handlers, ref } = useNativeFieldValidation<HTMLInputElement>({onBlur,onChange,onInvalid}, props.value)
  return <><input ref={ref} {...props} {...handlers} aria-invalid={Boolean(error) || props['aria-invalid']} aria-describedby={[describedBy, error ? id : ''].filter(Boolean).join(' ') || undefined}/>
    {error && <span className="recipient-field-error" id={id} role="alert">{error}</span>}</>
}

export function ValidatedTextarea({ onBlur, onChange, onInvalid, 'aria-describedby': describedBy, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { id, error, handlers, ref } = useNativeFieldValidation<HTMLTextAreaElement>({onBlur,onChange,onInvalid}, props.value)
  return <><textarea ref={ref} {...props} {...handlers} aria-invalid={Boolean(error) || props['aria-invalid']} aria-describedby={[describedBy, error ? id : ''].filter(Boolean).join(' ') || undefined}/>
    {error && <span className="recipient-field-error" id={id} role="alert">{error}</span>}</>
}
