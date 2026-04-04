import { useState } from "react";
import { useNavigate } from "react-router-dom";

export default function CompleteProfile() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);

  const [basic, setBasic] = useState({
    age: "",
    gender: "",
    employment: "",
    location: "",
  });

  const [income, setIncome] = useState([{ type: "", amount: "" }]);
  const [expenses, setExpenses] = useState([{ type: "", amount: "" }]);
  const [savings, setSavings] = useState([{ type: "", amount: "" }]);

  // dynamic add
  const addField = (setter, data) => {
    setter([...data, { type: "", amount: "" }]);
  };

  // update dynamic
  const updateField = (index, field, value, data, setter) => {
    const updated = [...data];
    updated[index][field] = value;
    setter(updated);
  };

  const handleSubmit = () => {
    const payload = {
      basic,
      financial: { income, expenses, savings },
    };

    console.log(payload);

    // TODO API
    navigate("/dashboard");
  };

  return (
    <div className="min-h-screen bg-slate-900 flex justify-center items-center">
      <div className="bg-slate-800 p-8 rounded-xl w-[600px] text-white">

        {/* Progress */}
        <div className="w-full bg-slate-700 h-2 rounded mb-6">
          <div
            className="bg-green-500 h-2 rounded"
            style={{ width: `${(step / 2) * 100}%` }}
          />
        </div>

        {/* STEP 1 */}
        {step === 1 && (
          <>
            <h2 className="text-xl font-bold mb-4">Basic Info</h2>

            <div className="grid grid-cols-2 gap-4">
              <input
                placeholder="Age"
                className="input"
                onChange={(e) =>
                  setBasic({ ...basic, age: e.target.value })
                }
              />

              <input
                placeholder="Gender"
                className="input"
                onChange={(e) =>
                  setBasic({ ...basic, gender: e.target.value })
                }
              />

              <input
                placeholder="Employment"
                className="input"
                onChange={(e) =>
                  setBasic({ ...basic, employment: e.target.value })
                }
              />

              <input
                placeholder="Location"
                className="input"
                onChange={(e) =>
                  setBasic({ ...basic, location: e.target.value })
                }
              />
            </div>

            <button
              onClick={() => setStep(2)}
              className="btn mt-6 w-full"
            >
              Next
            </button>
          </>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <>
            <h2 className="text-xl font-bold mb-4">Financial Info</h2>

            {/* Income */}
            <Section
              title="Income"
              data={income}
              setData={setIncome}
              addField={addField}
              updateField={updateField}
            />

            {/* Expenses */}
            <Section
              title="Expenses"
              data={expenses}
              setData={setExpenses}
              addField={addField}
              updateField={updateField}
            />

            {/* Savings */}
            <Section
              title="Savings"
              data={savings}
              setData={setSavings}
              addField={addField}
              updateField={updateField}
            />

            {/* Upload */}
            <input
              type="file"
              className="mt-4"
            />

            <button
              onClick={handleSubmit}
              className="btn mt-6 w-full"
            >
              Submit
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// reusable section
function Section({ title, data, setData, addField, updateField }) {
  return (
    <div className="mb-4">
      <h3 className="font-semibold mb-2">{title}</h3>

      {data.map((item, index) => (
        <div key={index} className="flex gap-2 mb-2">
          <input
            placeholder="Type"
            className="input flex-1"
            onChange={(e) =>
              updateField(index, "type", e.target.value, data, setData)
            }
          />
          <input
            placeholder="Amount"
            className="input flex-1"
            onChange={(e) =>
              updateField(index, "amount", e.target.value, data, setData)
            }
          />
        </div>
      ))}

      <button
        onClick={() => addField(setData, data)}
        className="text-green-400 text-sm"
      >
        + Add {title}
      </button>
    </div>
  );
}