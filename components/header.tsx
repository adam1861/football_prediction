export function Header() {
  return (
    <header className="site-header">
      <a href="#main" className="brand">
        <span className="brand-icon" aria-hidden="true">
          F/
        </span>{" "}
        Football Forecast Lab
      </a>
      <nav aria-label="Main navigation">
        <a href="#predict">Predict a match</a>
        <a href="#results">Results</a>
        <a href="#backtest">Backtest explorer</a>
        <a href="#method">Method</a>
      </nav>
      <span className="pill">Research portfolio</span>
    </header>
  )
}
