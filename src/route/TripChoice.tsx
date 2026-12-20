import { useId, type ReactNode } from 'react'
import { INTERESTS, interestNames, type Interest } from '../interest/interest.ts'

interface ChoiceProps<T> {
  value: T | undefined
  onChoose: (value: T) => void
}

export function InterestChoice({ title = 'Your interest', value, onChoose }: ChoiceProps<Interest> & { title?: string }) {
  return (
    <Choice title={title} options={INTERESTS} value={value} onChoose={onChoose}>
      {(interest) => interestNames[interest]}
    </Choice>
  )
}

interface Props<T> extends ChoiceProps<T> {
  title: string
  options: readonly T[]
  children: (option: T) => ReactNode
}

function Choice<T extends string | number>({ title, options, value, onChoose, children }: Props<T>) {
  const name = useId()
  return (
    <fieldset className="choice">
      <legend>{title}</legend>
      <div>
        {options.map((option) => (
          <label key={option}>
            <input type="radio" name={name} checked={option === value} onChange={() => onChoose(option)} />
            <span>{children(option)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
