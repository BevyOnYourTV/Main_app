import type { ComponentPropsWithoutRef } from 'react'
import { Link } from 'react-router'
import './Button.css'

type ButtonProps =
  | Omit<ComponentPropsWithoutRef<'button'>, 'className'>
  | Omit<ComponentPropsWithoutRef<typeof Link>, 'className'>

export default function Button(props: ButtonProps) {
  if ('to' in props) return <Link className="console-button" {...props} />
  return <button type="button" className="console-button" {...props} />
}
