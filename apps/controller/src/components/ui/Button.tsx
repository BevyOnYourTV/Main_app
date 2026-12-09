
type ButtonProps = {
  ariaLabel?: string
  children: React.ReactNode
  onClick?: () => void
  onPointerCancel?: () => void
  onPointerDown?: () => void
  onPointerLeave?: () => void
  onPointerUp?: () => void
  size?: 'controller'
  type?: 'button' | 'submit' | 'reset'
  variant?: 'default' | 'outline'
}

export function Button(ButtonProps: ButtonProps) {
  const {
    ariaLabel,
    children,
    onClick,
    onPointerCancel,
    onPointerDown,
    onPointerLeave,
    onPointerUp,
    type,
  } = ButtonProps

  return (
    <button
      aria-label={ariaLabel}
      onClick={onClick}
      onPointerCancel={onPointerCancel}
      onPointerDown={onPointerDown}
      onPointerLeave={onPointerLeave}
      onPointerUp={onPointerUp}
      type={type}
      className="bg-gray-800 text-white rounded-md p-2 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {children}
    </button>
  )
}
