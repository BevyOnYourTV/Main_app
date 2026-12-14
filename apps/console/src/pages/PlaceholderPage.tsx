type PlaceholderPageProps = {
  name: 'Games' | 'Settings'
}

export default function PlaceholderPage({ name }: PlaceholderPageProps) {
  return (
    <div className="console-placeholder">
      <title>{`${name} | AirConsole`}</title>
      <h1 className="console-heading">{name}</h1>
      <p>Coming soon.</p>
    </div>
  )
}
