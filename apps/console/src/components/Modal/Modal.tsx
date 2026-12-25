import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'

type ModalProps = {
  title: string
  children: ReactNode
  onCancel: () => void
}

export default function Modal({ title, children, onCancel }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={onCancel}
      className="m-auto w-lg max-w-[90vw] rounded-lg bg-white p-6 text-black shadow-xl backdrop:bg-black/60"
    >
      <h2 id={titleId} className="console-heading">{title}</h2>
      {children}
    </dialog>
  )
}
