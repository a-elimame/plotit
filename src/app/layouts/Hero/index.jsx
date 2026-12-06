import './Hero.css';

function Hero() {
  return (
    <div className="hero-section">
      <div className="hero-container">
        <div className="hero-left">
          <h1>Les maths prennent vie.</h1>
          <p>
            Tracez des fonctions, explorez des équations et donnez vie aux concepts mathématiques abstraits grâce à des outils interactifs simples, conçus pour les étudiants.
          </p>
          <div className="hero-button-section">
            <button className="btn scale-animated margin-bottom-20">
              Tracer votre première fonction →
            </button>
            <span>
              Tracé de fonctions · Résolution d’équations · Outils mathématiques
            </span>
          </div>
        </div>

        <div className="hero-right">
          <div className="hero-right-window">
            <div className="window-header">
              <div></div>
              <div></div>
              <div></div>
              <span className="window-title">Plotit — Espace de tracé</span>
            </div>

            <div className="hero-preview-viewport">
              <iframe
                className="hero-preview-frame"
                title="Espace de tracé Plotit"
                src="/plot"
                loading="eager"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Hero;
