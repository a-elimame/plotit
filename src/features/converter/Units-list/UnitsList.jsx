import "./UnitsList.css";
import {
  Ruler,
  Square,
  FlaskConical,
  Weight,
  Clock,
  Thermometer,
  Gauge,
  Zap,
  HardDrive,
  GaugeCircle,
} from "lucide-react";
import { useState } from "react";

function UnitList({ selectedCategory, setSelectedCategory }) {
  return (
    <div className="Units-list">
      <h3>CATEGORIES</h3>
      <select
        id="mobile-select"
        name="cateGory"
        className="mobile-category"
        value={selectedCategory}
        onChange={(e) => setSelectedCategory(e.target.value)}
      >
        {[
          "Length",
          "Area",
          "Volume",
          "Mass",
          "Time",
          "Temperature",
          "Speed",
          "Pressure",
          "Energy",
          "Digital storage",
        ].map((category) => (
          <option key={category} value={category}>
            {category}
          </option>
        ))}
      </select>
      <button
        onClick={() => setSelectedCategory("Length")}
        className={`${selectedCategory === "Length" ? "active" : ""}`}
      >
        <Ruler size={18} strokeWidth={1.5} className="iconx" />
        Length
      </button>

      <button
        onClick={() => setSelectedCategory("Area")}
        className={`${selectedCategory === "Area" ? "active" : ""} `}
      >
        <Square size={18} strokeWidth={1.5} className="iconx" />
        Area
      </button>

      <button
        onClick={() => setSelectedCategory("Volume")}
        className={`${selectedCategory === "Volume" ? "active" : ""} `}
      >
        <FlaskConical size={18} strokeWidth={1.5} className="iconx" />
        Volume
      </button>

      <button
        onClick={() => setSelectedCategory("Mass")}
        className={`${selectedCategory === "Mass" ? "active" : ""} `}
      >
        <Weight size={18} strokeWidth={1.5} className="iconx" />
        Mass
      </button>

      <button
        onClick={() => setSelectedCategory("Time")}
        className={`${selectedCategory === "Time" ? "active" : ""} `}
      >
        <Clock size={18} strokeWidth={1.5} className="iconx" />
        Time
      </button>

      <button
        onClick={() => setSelectedCategory("Temperature")}
        className={`${selectedCategory === "Temperature" ? "active" : ""} `}
      >
        <Thermometer size={18} strokeWidth={1.5} className="iconx" />
        Temperature
      </button>

      <button
        onClick={() => setSelectedCategory("Speed")}
        className={`${selectedCategory === "Speed" ? "active" : ""} `}
      >
        <Gauge size={18} strokeWidth={1.5} className="iconx" />
        Speed
      </button>

      <button
        onClick={() => setSelectedCategory("Pressure")}
        className={`${selectedCategory === "Pressure" ? "active" : ""} `}
      >
        <GaugeCircle size={18} strokeWidth={1.5} className="iconx" />
        Pressure
      </button>

      <button
        onClick={() => setSelectedCategory("Energy")}
        className={`${selectedCategory === "Energy" ? "active" : ""} `}
      >
        <Zap size={18} strokeWidth={1.5} className="iconx" />
        Energy
      </button>
      <button
        onClick={() => setSelectedCategory("Digital storage")}
        className={`${selectedCategory === "Digital storage" ? "active" : ""} `}
      >
        <HardDrive size={18} strokeWidth={1.5} className="iconx" />
        Digital storage
      </button>
    </div>
  );
}
export default UnitList;
