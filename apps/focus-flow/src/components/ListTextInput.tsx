import { forwardRef, type ComponentPropsWithoutRef } from 'react'

export const ListTextInput = forwardRef<HTMLInputElement, ComponentPropsWithoutRef<'input'>>(
  function ListTextInput(props, ref) {
    return <input className="task-input" type="text" {...props} ref={ref} />
  },
)
