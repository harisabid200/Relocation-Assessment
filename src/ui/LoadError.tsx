type LoadErrorProps = {
  message: string
  onRetry: () => void
}

export function LoadError({ message, onRetry }: LoadErrorProps) {
  return <div className="data-load-error" role="alert">
    <p>{message}</p>
    <button className="secondary-button" type="button" onClick={onRetry}>Try again</button>
  </div>
}
