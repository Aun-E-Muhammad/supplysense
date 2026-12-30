import { useEffect, useState } from "react";
import { AreaChart, Area, BarChart, Bar, LineChart, Line, Legend, PieChart, Pie, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";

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
@import url("https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap");
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;font-family:Poppins,system-ui,sans-serif;background:#0a0a0a;color:#ededed}
.layout{display:flex;min-height:100vh}
nav{width:220px;flex-shrink:0;border-right:1px solid #232323;padding:16px}
nav h2{color:#22c55e;margin:4px 8px}nav p{margin:0 8px 16px;font-size:12px;color:#888}
nav button{display:block;width:100%;text-align:left;border:0;background:none;color:#aaa;padding:10px 12px}
nav button{transition:all .25s ease}
nav button:hover,nav button:focus-visible{color:#4ade80;background:#102118;box-shadow:0 0 14px rgba(34,197,94,.55);text-shadow:0 0 8px rgba(74,222,128,.7);transform:translateX(4px)}
nav button.on{background:#13251b;color:#22c55e}
main{flex:1;min-width:0;padding:24px}
.box{background:#141414;border:1px solid #262626;border-radius:14px;padding:18px;margin-bottom:16px;overflow-x:auto}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px}
.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));column-gap:16px}.two>*{min-width:0}
@media(max-width:800px){.two{grid-template-columns:1fr}}
.fab{position:fixed;right:20px;bottom:20px;width:60px;height:60px;border-radius:50%;margin:0;border:0;background:#16a34a;font-size:24px;box-shadow:0 0 18px rgba(34,197,94,.55);z-index:20}
.chat{position:fixed;right:12px;bottom:90px;width:min(3in,calc(100vw - 24px));height:min(5in,calc(100vh - 100px));display:flex;flex-direction:column;background:#141414;border:1px solid #2c2c2c;border-radius:16px;overflow:hidden;z-index:20;font-size:13px}
.chat-head{display:flex;justify-content:space-between;align-items:center;padding:8px 12px;background:#102118;color:#4ade80}
.chat-body{flex:1;overflow-y:auto;padding:10px;overflow-wrap:anywhere}
.bubble{background:#1f1f1f;border-radius:12px;padding:8px 10px;margin:6px 24px 6px 0;white-space:pre-wrap}
.bubble.me{background:#14532d;margin:6px 0 6px 24px}
.faq{display:block;width:100%;text-align:left;margin:6px 0}
.chat-input{display:flex;padding:6px;border-top:1px solid #2c2c2c}.chat-input input{flex:1;min-width:0}
main{padding-bottom:100px}
.split{display:grid;grid-template-columns:2fr 1fr;gap:16px}.split>*{min-width:0}
.card{margin-bottom:16px}.card h2{margin:8px 0 4px;font-size:26px}
.muted{color:#8a8a8a;font-size:13px}.up{color:#22c55e}.down{color:#f87171}
.head{display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px}
button,select,input{font:inherit;padding:8px 10px;margin:4px;border:1px solid #333;border-radius:8px;background:#1b1b1b;color:#ededed;cursor:pointer}
button.on{background:#16a34a;color:#fff}
table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:8px;border-bottom:1px solid #242424}
th{cursor:pointer;color:#8a8a8a}
.key{display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:3px 0}
@media(max-width:800px){.layout{display:block}nav{width:auto;border-right:0}nav button{display:inline-block;width:auto}.split{grid-template-columns:1fr}main{padding:12px}}`;

const tip = { contentStyle: { background: "#1b1b1b", border: "1px solid #333", borderRadius: 8 }, itemStyle: { color: "#ededed" } };
const short = (v) => Intl.NumberFormat("en", { notation: "compact" }).format(v);
// Display names only; the data and API keep the original names
const label = (f) => f.replace(/^GROCERY II$/, "GROCERY 2").replace(/^GROCERY I$/, "GROCERY 1");
const num = (v) => Number(v).toLocaleString();
const TABS = ["Overview", "Restock Planner", "Explore", "Compare Stores", "Insights", "Predict", "About"];

export default function App() {
  const [tab, setTab] = useState("Overview");
  const [options, setOptions] = useState(null);
  const [store, setStore] = useState("");
  const [family, setFamily] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [soon, setSoon] = useState(false);

  useEffect(() => {
    get("/filters").then(setOptions).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    let current = true; // ignore late replies for old filters
    setData(null);
    setError("");
    Promise.all([get("/summary", { store, family }), get("/daily", { store, family }), get("/by_family", { store })])
      .then(([summary, trend, table]) => current && setData({ summary, trend, table }))
      .catch((e) => current && setError(e.message));
    return () => { current = false; };
  }, [store, family]);

  return (
    <div className="layout">
      <style>{css}</style>
      <nav>
        <h2>SupplySense</h2>
        <p>Grocery Supply Demand Intelligence</p>
        {TABS.map((t) => (
          <button key={t} className={t === tab ? "on" : ""} onClick={() => { setTab(t); setSoon(false); }}>{t}</button>
        ))}
      </nav>
      <main>
      <div className="head">
        <h1>{tab}</h1>
        <div>
          {soon && <span className="muted">Ordering is coming soon </span>}
          <button className="on" onClick={() => setSoon(true)}>+ New Order</button>
        </div>
      </div>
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
            {options.families.map((f) => <option key={f} value={f}>{label(f)}</option>)}
          </select>
        </div>
      )}

      {(tab === "Overview" || tab === "Explore") && !data && !error && <div className="box">Loading…</div>}
      {tab === "Overview" && data && <Overview data={data} />}
      {tab === "Restock Planner" && options && <Restock options={options} />}
      {tab === "Compare Stores" && options && <Compare options={options} />}
      {tab === "Insights" && <Insights />}
      {tab === "Explore" && data && <Explore rows={data.table} />}
      {tab === "Predict" && options && <Predict options={options} />}
      {tab === "About" && <About />}
      </main>
      <SenSai />
    </div>
  );
}

const sum = (rows, key) => rows.reduce((total, r) => total + r[key], 0);

// Group daily rows into complete weeks or months only
function group(rows, period) {
  if (period === "Daily") return rows;
  const groups = {};
  rows.forEach((r) => {
    const d = new Date(r.date);
    const monday = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86400000);
    const key = period === "Weekly" ? monday.toISOString().slice(0, 10) : r.date.slice(0, 7);
    groups[key] = groups[key] || { date: key, sales: 0, days: 0 };
    groups[key].sales += r.sales;
    groups[key].days += 1;
  });
  const needed = (key) => (period === "Weekly" ? 7 : new Date(Date.UTC(+key.slice(0, 4), +key.slice(5), 0)).getUTCDate());
  return Object.values(groups).filter((g) => g.days >= needed(g.date));
}

function Card({ label, value, now, before, rows, field, color }) {
  const change = before ? ((now - before) / before) * 100 : null;
  return (
    <div className="box card">
      <div className="muted">{label}</div>
      <h2>{value}</h2>
      <div className={change >= 0 ? "up" : "down"}>
        {change === null ? "No earlier data" : `${change >= 0 ? "▲" : "▼"} ${Math.abs(change).toFixed(1)}%`}
      </div>
      <ResponsiveContainer width="100%" height={50}>
        <AreaChart data={rows}>
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Area dataKey={field} stroke={color} fill={color} fillOpacity={0.15} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function Overview({ data }) {
  const [period, setPeriod] = useState("Daily");
  const now = data.trend.slice(-28);
  const before = data.trend.slice(-56, -28);
  const mean = (rows, key) => (rows.length ? sum(rows, key) / rows.length : 0);
  const cards = [
    ["Sales", "sales", sum, "#22c55e"],
    ["Average daily sales", "sales", mean, "#14b8a6"],
    ["Items on promotion", "onpromotion", sum, "#f59e0b"],
    ["Active stores per day", "stores", mean, "#3b82f6"],
  ];

  const sorted = [...data.table].sort((a, b) => b.total - a.total);
  const colors = ["#22c55e", "#14b8a6", "#3b82f6", "#a855f7", "#f59e0b", "#525252"];
  const all = sum(sorted, "total");
  const slices = [...sorted.slice(0, 5), { family: "Others", total: sum(sorted.slice(5), "total") }]
    .map((s, i) => ({ ...s, name: label(s.family), fill: colors[i] }));

  return (
    <>
      <p className="muted">Cards show the last 28 days of data, compared with the 28 days before.</p>
      <div className="grid">
        {cards.map(([label, field, calc, color]) => (
          <Card key={label} label={label} field={field} color={color} rows={now}
            value={short(calc(now, field))} now={calc(now, field)} before={calc(before, field)} />
        ))}
      </div>
      <div className="split">
        <div className="box">
          <div className="head">
            <div><b>Sales trend</b><div className="muted">2017, complete periods only</div></div>
            <div>
              {["Daily", "Weekly", "Monthly"].map((p) => (
                <button key={p} className={p === period ? "on" : ""} onClick={() => setPeriod(p)}>{p}</button>
              ))}
            </div>
          </div>
          <ResponsiveContainer width="100%" height={320}>
            <AreaChart data={group(data.trend, period)}>
              <CartesianGrid stroke="#222" vertical={false} />
              <XAxis dataKey="date" stroke="#777" />
              <YAxis stroke="#777" tickFormatter={short} />
              <Tooltip {...tip} formatter={(v) => num(Math.round(v))} />
              <Area type="monotone" dataKey="sales" stroke="#22c55e" fill="#22c55e" fillOpacity={0.12} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="box">
          <b>Top families</b>
          <div className="muted">Share of 2017 sales, selected store</div>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={slices} dataKey="total" nameKey="name" innerRadius={55} outerRadius={85} stroke="none" />
              <Tooltip {...tip} formatter={(v) => num(Math.round(v))} />
            </PieChart>
          </ResponsiveContainer>
          {slices.map((s) => (
            <div className="key" key={s.family}>
              <span><span style={{ color: s.fill }}>● </span>{s.name}</span>
              <b>{all ? ((s.total / all) * 100).toFixed(1) : 0}%</b>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function Explore({ rows }) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("total");
  const shown = rows
    .filter((r) => label(r.family).toLowerCase().includes(search.toLowerCase()))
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
            <tr key={r.family}><td>{label(r.family)}</td><td>{num(r.total)}</td><td>{num(r.average)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Restock({ options }) {
  const [form, setForm] = useState({ store: options.stores[0], family: "BEVERAGES", stock: 0, onpromotion: 0, z: 1.65 });
  const [plan, setPlan] = useState(null);
  const [status, setStatus] = useState("");
  const set = (key) => (e) => { setForm({ ...form, [key]: e.target.value }); setPlan(null); setStatus(""); };

  async function run() {
    setPlan(null);
    setStatus("Calculating…");
    try {
      setPlan(await get("/restock", form));
      setStatus("");
    } catch (e) {
      setStatus(e.message);
    }
  }

  return (
    <>
      <div className="box">
        <label>Store <select value={form.store} onChange={set("store")}>{options.stores.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Family <select value={form.family} onChange={set("family")}>{options.families.map((f) => <option key={f} value={f}>{label(f)}</option>)}</select></label>
        <label>Stock already there <input type="number" min="0" value={form.stock} onChange={set("stock")} /></label>
        <label>Items on promotion per day <input type="number" min="0" value={form.onpromotion} onChange={set("onpromotion")} /></label>
        <label>Service level <select value={form.z} onChange={set("z")}>
          <option value="1.28">90%</option><option value="1.65">95%</option><option value="2.33">99%</option>
        </select></label>
        <button className="on" onClick={run}>Plan delivery</button>
        <p>{status}</p>
      </div>
      {plan && (
        <>
          <div className="grid">
            {[["7-day forecast", plan.forecast_total], ["Safety stock", plan.safety_stock], ["Suggested delivery", plan.suggested_delivery]].map(([name, value]) => (
              <div className="box" key={name}><div className="muted">{name}</div><h2>{num(value)}</h2></div>
            ))}
          </div>
          <div className="box">
            <b>Daily forecast</b>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={plan.days}>
                <CartesianGrid stroke="#222" vertical={false} />
                <XAxis dataKey="date" stroke="#777" />
                <YAxis stroke="#777" tickFormatter={short} />
                <Tooltip {...tip} formatter={(v) => num(v)} />
                <Area type="monotone" dataKey="forecast" stroke="#22c55e" fill="#22c55e" fillOpacity={0.12} />
              </AreaChart>
            </ResponsiveContainer>
            <table>
              <thead><tr><th>Date</th><th>Forecast sales</th></tr></thead>
              <tbody>{plan.days.map((d) => <tr key={d.date}><td>{d.date}</td><td>{num(d.forecast)}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="box muted">
            Delivery = forecast + safety stock − stock already there. This is an estimate: it assumes delivery arrives before the week starts.
            For perishable goods, deliver in smaller batches. Units differ between families.
          </div>
        </>
      )}
    </>
  );
}

function Compare({ options }) {
  const [a, setA] = useState(options.stores[0]);
  const [b, setB] = useState(options.stores[1]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setResult(null);
    setError("");
    Promise.all([get("/daily", { store: a }), get("/daily", { store: b })])
      .then(([first, second]) => current && setResult({ first, second }))
      .catch((e) => current && setError(e.message));
    return () => { current = false; };
  }, [a, b]);

  const rows = {};
  if (result) {
    result.first.forEach((r) => (rows[r.date] = { date: r.date, a: r.sales }));
    result.second.forEach((r) => (rows[r.date] = { ...rows[r.date], date: r.date, b: r.sales }));
  }
  const merged = Object.values(rows).sort((x, y) => x.date.localeCompare(y.date));
  const picker = (value, change) => (
    <select value={value} onChange={(e) => change(Number(e.target.value))}>
      {options.stores.map((s) => <option key={s} value={s}>Store {s}</option>)}
    </select>
  );

  return (
    <>
      <div className="box">{picker(a, setA)} compared with {picker(b, setB)}</div>
      {!result && <div className="box">{error || "Loading…"}</div>}
      {result && (
        <>
          <div className="grid">
            {[[a, result.first], [b, result.second]].map(([store, days], i) => (
              <div className="box" key={i}>
                <div className="muted">Store {store}: total sales in 2017</div>
                <h2>{num(Math.round(sum(days, "sales")))}</h2>
                <div className="muted">Average per day: {num(Math.round(sum(days, "sales") / days.length))}</div>
              </div>
            ))}
          </div>
          <div className="box">
            <b>Daily sales</b>
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={merged}>
                <CartesianGrid stroke="#222" vertical={false} />
                <XAxis dataKey="date" stroke="#777" />
                <YAxis stroke="#777" tickFormatter={short} />
                <Tooltip {...tip} formatter={(v) => num(v)} />
                <Legend />
                <Line dataKey="a" name={`Store ${a}`} stroke="#22c55e" dot={false} />
                <Line dataKey="b" name={`Store ${b}`} stroke="#3b82f6" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </>
  );
}

function Insights() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    get("/insights").then(setData).catch((e) => setError(e.message));
  }, []);

  if (!data) return <div className="box">{error || "Loading…"}</div>;

  const best = (rows) => rows.reduce((top, r) => (r.sales > top.sales ? r : top));
  const chart = (title, note, rows, bars) => (
    <div className="box">
      <b>{title}</b>
      <div className="muted">{note}</div>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={rows}>
          <CartesianGrid stroke="#222" vertical={false} />
          <XAxis dataKey="name" stroke="#777" tickFormatter={label} />
          <YAxis stroke="#777" tickFormatter={short} />
          <Tooltip {...tip} labelFormatter={label} formatter={(v) => num(v)} cursor={{ fill: "#1f1f1f" }} />
          {bars.length > 1 && <Legend />}
          {bars.map(([key, name, color]) => <Bar key={key} dataKey={key} name={name} fill={color} radius={[6, 6, 0, 0]} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
  const one = [["sales", "Average daily sales", "#22c55e"]];

  return (
    <>
      <p className="muted">Calculated live from 2017 data. These are patterns, not proof of cause.</p>
      <div className="two">
      {chart("Sales by weekday", `Highest day: ${best(data.weekday).name}. Plan stock to arrive before it.`, data.weekday, one)}
      {chart("Holidays and events", `Higher on average: ${best(data.holiday).name.toLowerCase()}.`, data.holiday, one)}
      {chart("Sales by store type", `Type ${best(data.store_type).name} stores sell the most per day.`, data.store_type, one)}
      {chart("Promotions, top 5 families", "Average sales per store per day, with and without promotion.", data.promotion,
        [["without", "Without promotion", "#525252"], ["with", "With promotion", "#22c55e"]])}
      </div>
    </>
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
      <label>Family <select value={form.family} onChange={set("family")}>{options.families.map((f) => <option key={f} value={f}>{label(f)}</option>)}</select></label>
      <label>Date <input type="date" min={day(1)} max={day(7)} value={form.date} onChange={set("date")} /></label>
      <label>Items on promotion <input type="number" min="0" value={form.onpromotion} onChange={set("onpromotion")} /></label>
      <button className="on" onClick={run}>Predict</button>
      <p>{result}</p>
      <small>Test results (last 28 days): MAE 71.4, RMSE 248.7, R² 0.963. Baseline MAE: 89.6.</small>
    </div>
  );
}

const FAQS = [
  "What is safety stock?",
  "How do I calculate a reorder point?",
  "What z value gives a 95% service level?",
  "What is a fill rate?",
  "How can I reduce spoilage of fresh produce?",
  "How should I store bananas?",
];

function SenSai() {
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [faqs, setFaqs] = useState(false);

  async function ask(text) {
    if (!text.trim() || busy) return;
    const last = [...chat].reverse().find((m) => m.answer);
    setChat((c) => [...c, { question: text }]);
    setQuestion("");
    setFaqs(false);
    setBusy(true);
    let reply;
    try {
      reply = await get("/ask", { question: text, previous_question: last?.question || "", previous_answer: last?.answer.slice(0, 600) || "" });
    } catch (e) {
      reply = { error: e.message };
    }
    setChat((c) => [...c.slice(0, -1), { question: text, ...reply }]);
    setBusy(false);
  }

  return (
    <>
      {open && (
        <div className="chat">
          <div className="chat-head">
            <b>SenSai</b>
            <span>
              <button onClick={() => setFaqs(!faqs)}>FAQs</button>
              <button aria-label="Close chat" onClick={() => setOpen(false)}>✕</button>
            </span>
          </div>
          <div className="chat-body">
            <div className="bubble">Hi, I'm SenSai. Ask me about stock and storing goods.</div>
            {chat.map((m, i) => (
              <div key={i}>
                <div className="bubble me">{m.question}</div>
                <div className="bubble">
                  {m.answer || m.error || <i>Typing...</i>}
                  {m.sources && (
                    <details>
                      <summary>Show sources</summary>
                      {m.sources.map((s) => <p key={s.id}><b>[{s.id}] {s.file}</b><br />{s.snippet}…</p>)}
                    </details>
                  )}
                </div>
              </div>
            ))}
            {(chat.length === 0 || faqs) && FAQS.map((f) => (
              <button className="faq" key={f} disabled={busy} onClick={() => ask(f)}>{f}</button>
            ))}
          </div>
          <div className="chat-input">
            <input placeholder="Ask SenSai" value={question} onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && ask(question)} />
            <button className="on" disabled={busy} onClick={() => ask(question)}>➤</button>
          </div>
        </div>
      )}
      <button className="fab" aria-label="Open SenSai assistant" onClick={() => setOpen(!open)}>{open ? "✕" : "💬"}</button>
    </>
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
