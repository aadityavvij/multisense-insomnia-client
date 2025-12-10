import React, { useState } from "react";
import {
  Activity,
  Brain,
  Heart,
  Eye,
  Zap,
  AlertCircle,
  CheckCircle,
  Info,
  TrendingUp,
  TrendingDown,
  FileText,
  BarChart3,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from "recharts";

const GROQ_API_KEY = process.env.REACT_APP_GROQ_API_KEY;


const App = () => {
  const [formData, setFormData] = useState({
    wavelet_mean: "",
    eeg_sample_entropy: "",
    eeg_shannon_entropy: "",
    eeg_rms: "",
    ecg_sample_entropy: "",
    ecg_shannon_entropy: "",
    ecg_rms: "",
    mean_rr: "",
    sdnn: "",
    rmssd: "",
    mean_hr: "",
    eog_sample_entropy: "",
    eog_shannon_entropy: "",
    eog_rms: "",
    zero_crossing_rate: "",
    emg_sample_entropy: "",
    emg_shannon_entropy: "",
    emg_rms: "",
    emg_activity: "",
    emg_mobility: "",
    emg_complexity: "",
  });

  const [result, setResult] = useState(null);
  const [doctorSummary, setDoctorSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingLLM, setLoadingLLM] = useState(false);
  const [error, setError] = useState(null);

  const apiUrl = "http://localhost:8000";

  const featureGroups = {
    EEG: {
      icon: Brain,
      color: "blue",
      features: [
        { key: "wavelet_mean", label: "Wavelet Mean" },
        { key: "eeg_sample_entropy", label: "Sample Entropy" },
        { key: "eeg_shannon_entropy", label: "Shannon Entropy" },
        { key: "eeg_rms", label: "RMS" },
      ],
    },
    ECG: {
      icon: Heart,
      color: "red",
      features: [
        { key: "ecg_sample_entropy", label: "Sample Entropy" },
        { key: "ecg_shannon_entropy", label: "Shannon Entropy" },
        { key: "ecg_rms", label: "RMS" },
        { key: "mean_rr", label: "Mean RR Interval" },
        { key: "sdnn", label: "SDNN" },
        { key: "rmssd", label: "RMSSD" },
        { key: "mean_hr", label: "Mean Heart Rate" },
      ],
    },
    EOG: {
      icon: Eye,
      color: "purple",
      features: [
        { key: "eog_sample_entropy", label: "Sample Entropy" },
        { key: "eog_shannon_entropy", label: "Shannon Entropy" },
        { key: "eog_rms", label: "RMS" },
        { key: "zero_crossing_rate", label: "Zero Crossing Rate" },
      ],
    },
    EMG: {
      icon: Zap,
      color: "yellow",
      features: [
        { key: "emg_sample_entropy", label: "Sample Entropy" },
        { key: "emg_shannon_entropy", label: "Shannon Entropy" },
        { key: "emg_rms", label: "RMS" },
        { key: "emg_activity", label: "Activity" },
        { key: "emg_mobility", label: "Mobility" },
        { key: "emg_complexity", label: "Complexity" },
      ],
    },
  };

  const colorMap = {
    blue: "bg-blue-500/20 border-blue-500/50 text-blue-400",
    red: "bg-red-500/20 border-red-500/50 text-red-400",
    purple: "bg-purple-500/20 border-purple-500/50 text-purple-400",
    yellow: "bg-yellow-500/20 border-yellow-500/50 text-yellow-400",
  };

  const handleInputChange = (key, value) => {
    setFormData((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const callGroq = async (limeExplanation, result) => {
    setLoadingLLM(true);
    try {
      const prompt = `
You are a medical expert. Your job is to convert a technical ML + LIME insomnia prediction into a structured JSON report.

### VERY IMPORTANT:
Return ONLY valid JSON. No Markdown. No commentary. No text outside the JSON.
Write in THIRD PERSON (e.g., "the patient has" instead of "you").

### JSON FORMAT TO FOLLOW EXACTLY:

{
  "summary": "Short medical paragraph in third person",
  "key_supporting_signals": [
    {
      "signal": "string",
      "meaning": "string",
      "impact": "string",
      "weight": float
    }
  ],
  "signals_lowering_confidence": [
    {
      "signal": "string",
      "reason": "string",
      "impact": "string",
      "weight": float
    }
  ],
  "final_interpretation": "1-2 sentence summary",
  "graph_data": {
    "positive_weights": [
      { "feature": "string", "weight": float }
    ],
    "negative_weights": [
      { "feature": "string", "weight": float }
    ]
  }
}

### MODEL PREDICTION:
Prediction Label: ${result.prediction_label}
Normal Probability: ${(result.probability_normal * 100).toFixed(1)}%
Insomnia Probability: ${(result.probability_insomnia * 100).toFixed(1)}%

### LIME EXPLANATION:
${JSON.stringify(limeExplanation, null, 2)}

### PRODUCE THE FINAL ANSWER AS CLEAN JSON NOW:
`;

      const res = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${GROQ_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "openai/gpt-oss-20b",
            messages: [{ role: "user", content: prompt }],
          }),
        }
      );

      const json = await res.json();
      const jsonText = json.choices[0].message.content;

      let cleanJson = null;
      try {
        cleanJson = JSON.parse(jsonText);
        setDoctorSummary(cleanJson);
      } catch (err) {
        console.error("LLM JSON parse failed:", err);
        setDoctorSummary({
          summary: "Failed to generate structured explanation.",
          key_supporting_signals: [],
          signals_lowering_confidence: [],
          final_interpretation: "Error in processing",
          graph_data: { positive_weights: [], negative_weights: [] }
        });
      }
    } catch (err) {
      setDoctorSummary({
        summary: "Failed to generate doctor-friendly explanation.",
        key_supporting_signals: [],
        signals_lowering_confidence: [],
        final_interpretation: "Error in processing",
        graph_data: { positive_weights: [], negative_weights: [] }
      });
    }
    setLoadingLLM(false);
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    setDoctorSummary(null);

    const payload = {};
    Object.keys(formData).forEach((key) => {
      if (formData[key] !== "") payload[key] = parseFloat(formData[key]);
    });

    try {
      const res = await fetch(`${apiUrl}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("API error");

      const data = await res.json();
      setResult(data);

      if (data.explanation) {
        callGroq(data.explanation, data);
      }
    } catch (err) {
      setError(err.message);
    }

    setLoading(false);
  };

  const InputScreen = () => (
    <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
      {Object.entries(featureGroups).map(([groupName, group]) => {
        const Icon = group.icon;
        return (
          <div
            key={groupName}
            className="bg-gray-800 rounded-xl p-6 border border-gray-700 shadow-xl"
          >
            <div className="flex items-center mb-4">
              <div className={`p-2 rounded-lg ${colorMap[group.color]} mr-3`}>
                <Icon className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-bold">{groupName} Features</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {group.features.map((f) => (
                <div key={f.key}>
                  <label className="text-sm text-gray-300 mb-1 block">
                    {f.label}
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={formData[f.key]}
                    onChange={(e) => handleInputChange(f.key, e.target.value)}
                    className="w-full bg-gray-900 border border-gray-600 rounded-lg px-4 py-2"
                    placeholder="Optional"
                  />
                </div>
              ))}
            </div>
          </div>
        );
      })}

      <div className="flex gap-4 col-span-full mt-2">
        <button
          onClick={handleSubmit}
          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-bold"
        >
          {loading ? "Analyzing..." : "Analyze Sleep Pattern"}
        </button>
        <button
          onClick={() => window.location.reload()}
          className="bg-gray-700 hover:bg-gray-600 text-white py-3 px-6 rounded-lg"
        >
          Clear
        </button>
      </div>
    </div>
  );

  const ResultScreen = () => {
    // Prepare chart data
    const chartData = doctorSummary?.graph_data ? [
      ...(doctorSummary.graph_data.positive_weights || []).map(item => ({
        name: item.feature,
        value: item.weight,
        type: 'positive'
      })),
      ...(doctorSummary.graph_data.negative_weights || []).map(item => ({
        name: item.feature,
        value: Math.abs(item.weight),
        type: 'negative'
      }))
    ].sort((a, b) => b.value - a.value) : [];

    return (
      <div className="max-w-6xl mx-auto mt-8">
        <button
          onClick={() => setResult(null)}
          className="mb-6 bg-gray-700 hover:bg-gray-600 text-white py-2 px-4 rounded-lg"
        >
          ← Back to Input
        </button>

        {/* Prediction Card */}
        <div
          className={`rounded-xl p-6 border-2 shadow-xl ${
            result.prediction === 1
              ? "bg-orange-900/20 border-orange-500"
              : "bg-green-900/20 border-green-500"
          }`}
        >
          <div className="flex items-center mb-4">
            {result.prediction === 1 ? (
              <AlertCircle className="w-8 h-8 text-orange-400 mr-3" />
            ) : (
              <CheckCircle className="w-8 h-8 text-green-400 mr-3" />
            )}
            <div>
              <h3 className="text-2xl font-bold">{result.prediction_label}</h3>
            </div>
          </div>

          {/* Probabilities */}
          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-sm">
                <span>Normal</span>
                <span className="font-bold text-green-400">
                  {(result.probability_normal * 100).toFixed(1)}%
                </span>
              </div>
              <div className="w-full bg-gray-700 rounded-full h-3">
                <div
                  className="bg-green-500 h-full rounded-full"
                  style={{
                    width: `${result.probability_normal * 100}%`,
                  }}
                ></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-sm">
                <span>Insomnia</span>
                <span className="font-bold text-orange-400">
                  {(result.probability_insomnia * 100).toFixed(1)}%
                </span>
              </div>
              <div className="w-full bg-gray-700 rounded-full h-3">
                <div
                  className="bg-orange-500 h-full rounded-full"
                  style={{
                    width: `${result.probability_insomnia * 100}%`,
                  }}
                ></div>
              </div>
            </div>
          </div>
        </div>

        {/* Doctor Explanation with Enhanced UI */}
        {loadingLLM ? (
          <div className="mt-6 bg-gray-800 border border-gray-600 rounded-lg p-12 text-center">
            <div className="animate-pulse">
              <Activity className="w-12 h-12 text-blue-400 mx-auto mb-4 animate-spin" />
              <p className="text-gray-300">Generating detailed medical analysis...</p>
            </div>
          </div>
        ) : doctorSummary ? (
          <div className="mt-6 space-y-6">
            {/* Summary Card */}
            <div className="bg-gradient-to-br from-blue-900/30 to-purple-900/30 border border-blue-500/50 rounded-xl p-6 shadow-xl">
              <div className="flex items-center mb-4">
                <FileText className="w-6 h-6 text-blue-400 mr-3" />
                <h3 className="text-2xl font-bold text-blue-300">Medical Summary</h3>
              </div>
              <p className="text-gray-200 leading-relaxed text-lg">
                {doctorSummary.summary}
              </p>
            </div>

            {/* Feature Impact Visualization */}
            {chartData.length > 0 && (
              <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 shadow-xl">
                <div className="flex items-center mb-6">
                  <BarChart3 className="w-6 h-6 text-purple-400 mr-3" />
                  <h3 className="text-2xl font-bold text-gray-100">Feature Impact Analysis</h3>
                </div>
                <ResponsiveContainer width="100%" height={400}>
                  <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 30, left: 120, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                    <XAxis type="number" stroke="#9CA3AF" />
                    <YAxis 
                      type="category" 
                      dataKey="name" 
                      stroke="#9CA3AF"
                      width={110}
                      tick={{ fontSize: 12 }}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#1F2937', 
                        border: '1px solid #374151',
                        borderRadius: '8px'
                      }}
                      formatter={(value) => value.toFixed(4)}
                    />
                    <Bar dataKey="value" radius={[0, 8, 8, 0]}>
                      {chartData.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={entry.type === 'positive' ? '#F59E0B' : '#3B82F6'} 
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <div className="flex justify-center gap-6 mt-4">
                  <div className="flex items-center">
                    <div className="w-4 h-4 bg-orange-500 rounded mr-2"></div>
                    <span className="text-sm text-gray-300">Increases Insomnia Risk</span>
                  </div>
                  <div className="flex items-center">
                    <div className="w-4 h-4 bg-blue-500 rounded mr-2"></div>
                    <span className="text-sm text-gray-300">Decreases Insomnia Risk</span>
                  </div>
                </div>
              </div>
            )}

            {/* Key Supporting Signals */}
            {doctorSummary.key_supporting_signals?.length > 0 && (
              <div className="bg-gray-800 border border-orange-500/50 rounded-xl p-6 shadow-xl">
                <div className="flex items-center mb-4">
                  <TrendingUp className="w-6 h-6 text-orange-400 mr-3" />
                  <h3 className="text-xl font-bold text-orange-300">Key Supporting Signals</h3>
                </div>
                <div className="space-y-4">
                  {doctorSummary.key_supporting_signals.map((signal, idx) => (
                    <div key={idx} className="bg-gray-900/50 rounded-lg p-4 border border-orange-500/30">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-bold text-orange-200">{signal.signal}</h4>
                        <span className="text-orange-400 font-mono text-sm bg-orange-500/20 px-2 py-1 rounded">
                          +{Math.abs(signal.weight).toFixed(3)}
                        </span>
                      </div>
                      <p className="text-gray-300 text-sm mb-2">
                        <span className="font-semibold text-gray-200">Meaning:</span> {signal.meaning}
                      </p>
                      <p className="text-gray-300 text-sm">
                        <span className="font-semibold text-gray-200">Impact:</span> {signal.impact}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Signals Lowering Confidence */}
            {doctorSummary.signals_lowering_confidence?.length > 0 && (
              <div className="bg-gray-800 border border-blue-500/50 rounded-xl p-6 shadow-xl">
                <div className="flex items-center mb-4">
                  <TrendingDown className="w-6 h-6 text-blue-400 mr-3" />
                  <h3 className="text-xl font-bold text-blue-300">Protective Factors</h3>
                </div>
                <div className="space-y-4">
                  {doctorSummary.signals_lowering_confidence.map((signal, idx) => (
                    <div key={idx} className="bg-gray-900/50 rounded-lg p-4 border border-blue-500/30">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-bold text-blue-200">{signal.signal}</h4>
                        <span className="text-blue-400 font-mono text-sm bg-blue-500/20 px-2 py-1 rounded">
                          {signal.weight.toFixed(3)}
                        </span>
                      </div>
                      <p className="text-gray-300 text-sm mb-2">
                        <span className="font-semibold text-gray-200">Reason:</span> {signal.reason}
                      </p>
                      <p className="text-gray-300 text-sm">
                        <span className="font-semibold text-gray-200">Impact:</span> {signal.impact}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Final Interpretation */}
            <div className="bg-gradient-to-br from-purple-900/30 to-blue-900/30 border border-purple-500/50 rounded-xl p-6 shadow-xl">
              <div className="flex items-center mb-4">
                <Info className="w-6 h-6 text-purple-400 mr-3" />
                <h3 className="text-xl font-bold text-purple-300">Clinical Interpretation</h3>
              </div>
              <p className="text-gray-200 text-lg leading-relaxed">
                {doctorSummary.final_interpretation}
              </p>
            </div>
          </div>
        ) : null}

        {/* LIME Explanation */}
        <div className="mt-6 bg-gray-800 border border-gray-700 rounded-lg p-4">
          <h3 className="font-bold text-gray-100 mb-4 flex items-center">
            <Activity className="w-5 h-5 mr-2 text-purple-400" />
            Technical LIME Explanation
          </h3>

          {/* Positive Features */}
          {result.explanation.top_positive_features?.length > 0 && (
            <div className="mb-4">
              <div className="flex items-center text-sm font-medium text-green-400 mb-2">
                <TrendingUp className="w-4 h-4 mr-1" />
                Increasing Insomnia Risk
              </div>

              <div className="space-y-1">
                {result.explanation.top_positive_features.slice(0, 3).map(
                  (item, idx) => (
                    <div key={idx} className="text-xs bg-gray-900 rounded p-2">
                      <div className="flex justify-between">
                        <span>{item.feature}</span>
                        <span className="text-green-400 font-mono">
                          +{Math.abs(item.weight).toFixed(3)}
                        </span>
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          )}

          {/* Negative Features */}
          {result.explanation.top_negative_features?.length > 0 && (
            <div>
              <div className="flex items-center text-sm font-medium text-blue-400 mb-2">
                <TrendingDown className="w-4 h-4 mr-1" />
                Decreasing Insomnia Risk
              </div>

              <div className="space-y-1">
                {result.explanation.top_negative_features.slice(0, 3).map(
                  (item, idx) => (
                    <div key={idx} className="text-xs bg-gray-900 rounded p-2">
                      <div className="flex justify-between">
                        <span>{item.feature}</span>
                        <span className="text-blue-400 font-mono">
                          {item.weight.toFixed(3)}
                        </span>
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-gray-100 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <div className="flex items-center justify-center mb-4">
            <Activity className="w-12 h-12 text-blue-400 mr-3" />
            <h1 className="text-5xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
              Insomnia Detection System
            </h1>
          </div>
          <p className="text-gray-400 text-lg">
            AI-Powered Sleep Disorder Analysis with Explainable Insights
          </p>
        </div>

        {!result ? <InputScreen /> : <ResultScreen />}
      </div>
    </div>
  );
};

export default App;