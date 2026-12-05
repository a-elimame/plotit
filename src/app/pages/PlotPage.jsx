import '../styles/graph.css';
import Navbar from '../layouts/Navbar';
import Plotter from '../../features/plotter';

function PlotPage() {
  return (
    <div className="plot-page">
      <Navbar />
      <Plotter />
    </div>
  );
}

export default PlotPage;
