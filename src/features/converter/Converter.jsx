import "./Converter.css";
import UnitList from "./Units-list/UnitsList";
import ConversionInput from "./Conversion-inputs/ConversionInputs";
import UnitSelector from "./Unit-selector/Unitselector";
import { useState, useEffect } from "react";
import units from "./units/units";
import conversionUnits from "./plotit-conversion-units.json";
function Converter() {
  const [fromUnit, setFromUnit] = useState("m");
  const [toUnit, setToUnit] = useState("m");
  const [selectedCategory, setSelectedCategory] = useState("Length");

  useEffect(() => {
    const firstUnit = units[selectedCategory][0].symbol;
    setFromUnit(firstUnit);
    setToUnit(firstUnit);
  }, [selectedCategory]);
  const availableUnits = conversionUnits.filter(
    (unit) => unit.type === selectedCategory,
  );
  const [inputValue, setInputValue] = useState("");
  const from = availableUnits.find((unit) => unit.symbol === fromUnit);
  const to = availableUnits.find((unit) => unit.symbol === toUnit);
  const formula =
    from && to && inputValue !== ""
      ? `${inputValue} ${from.symbol} = ${Number(
          (Number(inputValue) * from.conversion +
            (from.offset ?? 0) -
            (to.offset ?? 0)) /
            to.conversion,
        ).toFixed(8)} ${to.symbol}`
      : "";
  const [copied, setCopied] = useState(false);
  return (
    <>
      <div className="Converter-border">
        <div className="Converter-box">
          <div className="category-units">
            <div className="titles-conversion">
              <h1>Unit converter</h1>
              <p>Choose a category and enter your value.</p>
            </div>

            <UnitList
              className="CATEGORIES-list"
              selectedCategory={selectedCategory}
              setSelectedCategory={setSelectedCategory}
            />
          </div>

          <div className="value-conversion">
            <h3>VALUE CONVERSION</h3>

            <ConversionInput
              selectedCategory={selectedCategory}
              fromUnit={fromUnit}
              toUnit={toUnit}
              inputValue={inputValue}
              setInputValue={setInputValue}
            />

            <UnitSelector
              fromUnit={fromUnit}
              setFromUnit={setFromUnit}
              toUnit={toUnit}
              setToUnit={setToUnit}
              selectedCategory={selectedCategory}
            />
            <hr className="formula-divider" />
            <div className="conversion-formula">
              <h4>Conversion formula</h4>
              <div className="formula-content">
                <p>{formula || "Enter a value to see the formula"}</p>
                <button
                  className="copy-formula"
                  onClick={() => {
                    navigator.clipboard.writeText(formula);
                    setCopied(true);
                    setTimeout(() => {
                      setCopied(false);
                    }, 2000);
                  }}
                  disabled={!formula}
                >
                  {copied ? "Copied!" : "Copy"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
export default Converter;
