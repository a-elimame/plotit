import { useNavigate } from 'react-router-dom';


import './Hero.css';

function Hero() {

  const navigate = useNavigate();
  return (
    <div className="hero-section">
      <div className="hero-container">
        <div className="hero-left">
          <h1>Maths made visual.</h1>
          <p>
            Plot functions, Explore functions and give life to abstract concepts thanks to simple tools, made for students.
          </p>
          <div className="hero-button-section">
            <button onClick={() => { navigate('/plot') }} className="btn scale-animated margin-bottom-20">
              Plot your first function.
            </button>
            <span>
              Functions plotting · Chatbot help · Mathematical tools            </span>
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
