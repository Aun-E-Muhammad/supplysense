from pathlib import Path

import joblib
import pandas as pd
from rag import router
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

# Load everything once, when the server starts
ART = Path(__file__).parent / "artifacts"
sales = pd.read_csv(ART / "sales_2017.csv.gz", parse_dates=["date"])
stores = pd.read_csv(ART / "stores.csv")
holidays = set(pd.read_csv(ART / "holidays.csv", parse_dates=["date"])["date"])
families = dict(pd.read_csv(ART / "families.csv").values)  # name -> code
model = joblib.load(ART / "model.joblib")

app = FastAPI(title="SupplySense API")
app.include_router(router)
# Open to any website for now; limit to your frontend URL at deployment
app.add_middleware(CORSMiddleware, allow_origins=["*"],
                   allow_methods=["*"], allow_headers=["*"])


def filtered(store: int | None, family: str | None):
    df = sales
    if store is not None:
        df = df[df["store_nbr"] == store]
    if family is not None:
        df = df[df["family"] == family]
    return df


@app.get("/filters")
def filters():
    return {"stores": sorted(stores["store_nbr"].tolist()),
            "families": sorted(families),
            "last_date": str(sales["date"].max().date())}


@app.get("/summary")
def summary(store: int | None = None, family: str | None = None):
    df = filtered(store, family)
    if df.empty:
        raise HTTPException(404, "No data for this selection")
    daily = df.groupby("date")["sales"].sum()
    return {"total_sales": round(float(daily.sum()), 1),
            "average_daily_sales": round(float(daily.mean()), 1),
            "stores": int(df["store_nbr"].nunique()),
            "families": int(df["family"].nunique())}


@app.get("/trend")
def trend(store: int | None = None, family: str | None = None):
    daily = filtered(store, family).groupby("date")["sales"].sum()
    return [{"date": str(d.date()), "sales": round(float(v), 1)}
            for d, v in daily.items()]


@app.get("/predict")
def predict(store: int, family: str, date: str, onpromotion: int = 0):
    try:
        day = pd.Timestamp(date)
    except ValueError:
        raise HTTPException(400, "Use a date like 2017-08-20")

    last = sales["date"].max()
    if not last < day <= last + pd.Timedelta(days=7):
        raise HTTPException(400, "Date must be within 7 days after the last data date")

    history = filtered(store, family).set_index("date")["sales"]
    lag_days = [day - pd.Timedelta(days=d) for d in (7, 14, 21, 28)]
    if family not in families or not all(d in history.index for d in lag_days):
        raise HTTPException(404, "Not enough history for this store and family")

    lags = [float(history[d]) for d in lag_days]
    row = pd.DataFrame([{
        "lag_7": lags[0], "lag_14": lags[1], "lag_21": lags[2], "lag_28": lags[3],
        "avg_4wk": sum(lags) / 4,
        "weekday": day.dayofweek, "month": day.month,
        "holiday": int(day in holidays),
        "onpromotion": onpromotion, "store_nbr": store,
        "family_code": families[family],
    }])
    return {"predicted_sales": round(float(model.predict(row)[0]), 1),
            "note": "Model estimate of retail sales, not a guaranteed order quantity"}
@app.get("/by_family")
def by_family(store: int | None = None):
    grouped = filtered(store, None).groupby("family")["sales"].agg(["sum", "mean"])
    return [{"family": name, "total": round(float(r["sum"]), 1),
             "average": round(float(r["mean"]), 1)}
            for name, r in grouped.iterrows()]
@app.get("/daily")
def daily(store: int | None = None, family: str | None = None):
    df = filtered(store, family)
    out = df.groupby("date").agg(sales=("sales", "sum"), onpromotion=("onpromotion", "sum"))
    out["stores"] = df[df["sales"] > 0].groupby("date")["store_nbr"].nunique()
    out = out.fillna(0)
    return [{"date": str(d.date()), "sales": round(float(r["sales"]), 1),
             "onpromotion": int(r["onpromotion"]), "stores": int(r["stores"])}
            for d, r in out.iterrows()]
# Paste this at the bottom of backend/main.py
@app.get("/restock")
def restock(store: int, family: str, stock: float = 0, onpromotion: int = 0, z: float = 1.65):
    if family not in families:
        raise HTTPException(404, "Unknown family")
    if stock < 0 or onpromotion < 0 or z < 0:
        raise HTTPException(400, "Values cannot be negative")

    data = filtered(store, family).set_index("date")
    history = data["sales"]
    last = sales["date"].max()

    def features(day, promo):
        lags = history.reindex([day - pd.Timedelta(days=d) for d in (7, 14, 21, 28)])
        if lags.isna().any():
            return None
        lag_7, lag_14, lag_21, lag_28 = lags.tolist()
        return {"lag_7": lag_7, "lag_14": lag_14, "lag_21": lag_21, "lag_28": lag_28,
                "avg_4wk": lags.mean(), "weekday": day.dayofweek, "month": day.month,
                "holiday": int(day in holidays), "onpromotion": promo,
                "store_nbr": store, "family_code": families[family]}

    # 1. Next 7 days
    days = [last + pd.Timedelta(days=i) for i in range(1, 8)]
    future = [features(d, onpromotion) for d in days]
    # 2. Last 28 days (not used in training), to measure how wrong the model usually is
    past = [(history[d], features(d, data.at[d, "onpromotion"]))
            for d in data.index[data.index > last - pd.Timedelta(days=28)]]
    past = [(actual, row) for actual, row in past if row]
    if None in future or not past:
        raise HTTPException(404, "Not enough history for this store and family")

    forecast = model.predict(pd.DataFrame(future))
    errors = pd.Series([a for a, _ in past]) - model.predict(pd.DataFrame([r for _, r in past]))
    daily_error = float((errors ** 2).mean() ** 0.5)

    total = float(forecast.sum())
    safety = z * daily_error * 7 ** 0.5   # assumes daily errors are independent
    return {"days": [{"date": str(d.date()), "forecast": round(float(f), 1)}
                     for d, f in zip(days, forecast)],
            "forecast_total": round(total, 1),
            "safety_stock": round(safety, 1),
            "suggested_delivery": round(max(0.0, total + safety - stock), 1)}
# Paste this at the bottom of backend/main.py
@app.get("/insights")
def insights():
    daily = sales.groupby("date")["sales"].sum()

    order = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    weekday = daily.groupby(daily.index.day_name()).mean().reindex(order).dropna()

    day_type = daily.index.isin(list(holidays))
    holiday = daily.groupby(day_type).mean()

    per_store = sales.groupby(["store_nbr", "date"], as_index=False)["sales"].sum()
    store_type = per_store.merge(stores[["store_nbr", "type"]], on="store_nbr").groupby("type")["sales"].mean()

    top = sales.groupby("family")["sales"].sum().nlargest(5).index
    chosen = sales[sales["family"].isin(top)]
    promo = chosen.groupby(["family", chosen["onpromotion"] > 0])["sales"].mean().unstack()

    def value(v):
        return None if pd.isna(v) else round(float(v), 1)

    return {
        "weekday": [{"name": k[:3], "sales": value(v)} for k, v in weekday.items()],
        "holiday": [{"name": "Holiday or event" if k else "Normal day", "sales": value(v)}
                    for k, v in holiday.items()],
        "store_type": [{"name": k, "sales": value(v)} for k, v in store_type.items()],
        "promotion": [{"name": f, "without": value(promo.loc[f].get(False)),
                       "with": value(promo.loc[f].get(True))} for f in top],
    }