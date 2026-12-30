import { useEffect, useState } from "react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";

// On Vercel, set VITE_API_URL to your Render backend address
const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

async function get(path, params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== ""));
  const res = await fetch(`${API}${path}?${query}`);
  const body = await res.json();
  if (!res.ok) throw new Error(typeof body.detail === "string" ? body.detail : "Invalid input");
  return body;
}

const css = `
body{margin:0;font-family:system-ui,sans-serif;background:#f4f6f8;color:#1c2630}
main{max-width:1000px;margin:auto;padding:16px}
.box{background:#fff;border-radius:8px;padding:16px;margin:12px 0;overflow-x:auto}
.row{display:flex;gap:12px;flex-wrap:wrap}.row>.box{flex:1;min-width:160px}
button,select,input{font:inherit;padding:8px;margin:4px;border:1px solid #bbc;border-radius:6px}
button.on{background:#176b50;color:#fff}
table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:6px;border-bottom:1px solid #eee}
th{cursor:pointer}`;

const num = (v) => Number(v).toLocaleString();
const TABS = ["Overview", "Explore", "Predict", "Assistant", "About"];

export default function App() {
  const [tab, setTab] = useState("Overview");
  const [options, setOptions] = useState(null);
  const [store, setStore] = useState("");
  const [family, setFamily] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    get("/filters").then(setOptions).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    let current = true; // ignore late replies for old filters
    setData(null);
    setError("");
    Promise.all([get("/summary", { store, family }), get("/trend", { store, family }), get("/by_family", { store })])
      .then(([summary, trend, table]) => current && setData({ summary, trend, table }))
      .catch((e) => current && setError(e.message));
    return () => { current = false; };
  }, [store, family]);

  return (
    <main>
      <style>{css}</style>
      <h1>SupplySense</h1>
      <p>Grocery Supply Demand Intelligence</p>
      {TABS.map((t) => (
        <button key={t} className={t === tab ? "on" : ""} onClick={() => setTab(t)}>{t}</button>
      ))}
      {error && <div className="box">Error: {error}</div>}

      {(tab === "Overview" || tab === "Explore") && options && (
        <div className="box">
          Store
          <select value={store} onChange={(e) => setStore(e.target.value)}>
            <option value="">All</option>
            {options.stores.map((s) => <option key={s}>{s}</option>)}
          </select>
          Family
          <select value={family} onChange={(e) => setFamily(e.target.value)}>
            <option value="">All</option>
            {options.families.map((f) => <option key={f}>{f}</option>)}
          </select>
        </div>
      )}

      {(tab === "Overview" || tab === "Explore") && !data && !error && <div className="box">Loading…</div>}
      {tab === "Overview" && data && <Overview data={data} />}
      {tab === "Explore" && data && <Explore rows={data.table} />}
      {tab === "Predict" && options && <Predict options={options} />}
      {tab === "Assistant" && <Assistant />}
      {tab === "About" && <About />}
    </main>
  );
}

function Overview({ data }) {
  const cards = [["Total sales", "total_sales"], ["Average per day", "average_daily_sales"], ["Stores", "stores"], ["Families", "families"]];
  const top = [...data.table].sort((a, b) => b.total - a.total).slice(0, 10);
  return (
    <>
      <div className="row">
        {cards.map(([label, key]) => (
          <div className="box" key={key}>{label}<h2>{num(data.summary[key])}</h2></div>
        ))}
      </div>
      <div className="box">
        <h3>Daily sales in 2017</h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data.trend}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" /><YAxis width={80} /><Tooltip />
            <Line dataKey="sales" stroke="#176b50" dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="box">
        <h3>Top 10 families (selected store)</h3>
        <ResponsiveContainer width="100%" height={340}>
          <BarChart data={top} layout="vertical">
            <XAxis type="number" /><YAxis type="category" dataKey="family" width={150} interval={0} /><Tooltip />
            <Bar dataKey="total" fill="#176b50" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

function Explore({ rows }) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("total");
  const shown = rows
    .filter((r) => r.family.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => (sort === "family" ? a.family.localeCompare(b.family) : b[sort] - a[sort]));
  return (
    <div className="box">
      <input placeholder="Search family" value={search} onChange={(e) => setSearch(e.target.value)} />
      <table>
        <thead>
          <tr>
            <th onClick={() => setSort("family")}>Family ↕</th>
            <th onClick={() => setSort("total")}>Total sales ↕</th>
            <th onClick={() => setSort("average")}>Average per store per day ↕</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.family}><td>{r.family}</td><td>{num(r.total)}</td><td>{num(r.average)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Predict({ options }) {
  const next = new Date(options.last_date);
  const day = (n) => new Date(next.getTime() + n * 86400000).toISOString().slice(0, 10);
  const [form, setForm] = useState({ store: options.stores[0], family: "BEVERAGES", date: day(1), onpromotion: 0 });
  const [result, setResult] = useState("");
  const set = (key) => (e) => { setForm({ ...form, [key]: e.target.value }); setResult(""); };

  async function run() {
    setResult("Calculating…");
    try {
      const r = await get("/predict", form);
      setResult(`Predicted sales: ${num(r.predicted_sales)}. ${r.note}.`);
    } catch (e) {
      setResult(e.message);
    }
  }

  return (
    <div className="box">
      <label>Store <select value={form.store} onChange={set("store")}>{options.stores.map((s) => <option key={s}>{s}</option>)}</select></label>
      <label>Family <select value={form.family} onChange={set("family")}>{options.families.map((f) => <option key={f}>{f}</option>)}</select></label>
      <label>Date <input type="date" min={day(1)} max={day(7)} value={form.date} onChange={set("date")} /></label>
      <label>Items on promotion <input type="number" min="0" value={form.onpromotion} onChange={set("onpromotion")} /></label>
      <button className="on" onClick={run}>Predict</button>
      <p>{result}</p>
      <small>Test results (last 28 days): MAE 71.4, RMSE 248.7, R² 0.963. Baseline MAE: 89.6.</small>
    </div>
  );
}

function Assistant() {
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState(null);
  const [status, setStatus] = useState("");

  async function ask() {
    if (!question.trim()) return;
    setReply(null);
    setStatus("Thinking…");
    try {
      setReply(await get("/ask", { question }));
      setStatus("");
    } catch (e) {
      setStatus(e.message);
    }
  }

  return (
    <div className="box">
      <input style={{ width: "70%" }} placeholder="e.g. What is safety stock?" value={question}
        onChange={(e) => setQuestion(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask()} />
      <button className="on" onClick={ask}>Ask</button>
      <p>{status}</p>
      {reply && (
        <>
          <p style={{ whiteSpace: "pre-wrap" }}>{reply.answer}</p>
          <h4>Retrieved sources</h4>
          {reply.sources.map((s) => (
            <p key={s.id}><b>[{s.id}] {s.file}, page {s.page}</b><br /><small>{s.snippet}…</small></p>
          ))}
        </>
      )}
    </div>
  );
}

function About() {
  return (
    <div className="box">
      <h3>Method</h3>
      <p>Data: Kaggle Store Sales (Favorita grocery stores, Ecuador). Rows before a store’s first sale of a family were removed. A Random Forest forecasts sales up to 7 days ahead.</p>
      <h3>Key findings</h3>
      <p>Sales peak on weekends and in December. Holiday and event days average about 20% higher sales. Promotions go with higher sales, which does not prove they cause them.</p>
      <h3>Limitations</h3>
      <p>These are retail sales by product family, not supplier orders, stock or profit. Units are mixed and the data ends in August 2017.</p>
    </div>
  );
}
