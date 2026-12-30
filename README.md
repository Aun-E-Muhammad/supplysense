# SupplySense: Grocery Supply Demand Intelligence

SupplySense helps a grocery supplier decide how much of each product family to deliver to each store. It was built as an Introduction to Data Science semester project.

- **Live dashboard:** https://supplysense-one.vercel.app
- **Backend API docs:** https://supplysense-api-7ezj.onrender.com/docs
- **Dataset:** [Kaggle: Store Sales - Time Series Forecasting](https://www.kaggle.com/competitions/store-sales-time-series-forecasting) (Favorita grocery stores, Ecuador)

The backend runs on a free plan, so the first request after a quiet period can be slow.

## Problem

A supplier who delivers too little loses sales. One who delivers too much ties up money and risks spoilage. SupplySense forecasts demand and suggests a delivery quantity.

## Features

- Overview with key figures, sales trend and top product families
- Restock planner: 7-day forecast, safety stock and suggested delivery
- Searchable, sortable product family table
- Store comparison
- Insights: weekday, holiday, store type and promotion patterns
- Single-day sales prediction
- SenSai, a floating chat assistant that answers inventory questions with sources, with FAQs and follow-up support

## Screenshots

![Overview](screenshots/overview.png)
![Restock planner](screenshots/restock.png)
![Insights](screenshots/insights.png)
![Assistant](screenshots/assistant.png)

## Data preparation

- Raw data: 3,000,888 rows, 1 January 2013 to 15 August 2017, 54 stores, 33 product families.
- No missing values, duplicates or negative sales were found in `train.csv`.
- Rows before a store's first sale of a family were removed (556,208 rows), leaving 2,444,680. Later zero sales were kept.
- The analysis is in `notebooks/01_inspection.ipynb`.

## Key findings

- Sales are highest on weekends and in December.
- Holiday and event days average about 20% higher sales.
- Type A stores sell the most per day.
- Promoted items have higher average sales. This does not prove that promotions cause the increase.

## Model

A Random Forest Regressor predicts daily sales per store and family up to 7 days ahead. It uses sales from 7, 14, 21 and 28 days earlier, their average, weekday, month, holiday, items on promotion, store and family.

It was trained on data from 2016 to 2017 and tested on the last 28 days.

| Model | MAE | RMSE | R² |
|---|---|---|---|
| Baseline (same day last week) | 89.6 | 318.7 | 0.939 |
| Random Forest | 71.4 | 248.7 | 0.963 |

R² is high partly because sales differ greatly between stores and families. It is not an accuracy percentage.

**Restock calculation:** suggested delivery = 7-day forecast + safety stock - current stock. Safety stock = z × recent daily forecast error × √7.

## Knowledge assistant (RAG)

Short summary notes in `backend/knowledge` (each with source links) are split into chunks, converted to embeddings with a Google model and stored in a FAISS index. LangChain retrieves the closest chunks, and a Gemini model answers from them with citations. The assistant (SenSai) also receives the previous question and answer so that it can understand follow-ups.

## Architecture

```
React + Recharts (Vercel)  ->  FastAPI in Docker (Render)  ->  model, sales data, FAISS index
                                                           ->  Google Gemini API
```

## Technologies

Python, Pandas, NumPy, Matplotlib, Seaborn, Scikit-learn, LangChain, FAISS, FastAPI, React, Recharts, Docker, Git and GitHub.

## Run locally

You need Python 3.14, Node.js and a Google AI Studio API key.

**Backend**

```
cd backend
python -m pip install -r requirements.txt
```

Create `backend/.env`:

```
GOOGLE_API_KEY=your-key-here
```

Then:

```
python rag.py
python -m uvicorn main:app --reload
```

`python rag.py` rebuilds the search index and is only needed after the notes change.

**Frontend** (in a second terminal)

```
cd frontend
npm install
npm run dev
```

The frontend uses `http://127.0.0.1:8000` unless `VITE_API_URL` is set.

**Docker**

```
cd backend
docker build -t supplysense-api .
docker run --env-file .env -p 8000:8000 supplysense-api
```

## API

| Endpoint | Purpose |
|---|---|
| `/filters` | Available stores and families |
| `/summary`, `/trend`, `/daily` | Sales totals and time series |
| `/by_family` | Sales by product family |
| `/predict` | Forecast for one day |
| `/restock` | 7-day delivery plan |
| `/insights` | Sales patterns |
| `/ask` | Knowledge assistant |

## Deployment

- **Render:** Web Service, root directory `backend`, Docker, environment variable `GOOGLE_API_KEY`.
- **Vercel:** root directory `frontend`, environment variable `VITE_API_URL` set to the Render address.

## Limitations

- The figures are retail sales by product family, not supplier orders, stock or profit.
- The data is from Ecuador and ends in August 2017, so it does not describe current or Pakistani demand.
- Units differ between families.
- The safety stock formula assumes daily errors are independent and is only approximate.
- The "New Order" button is a placeholder for a future feature.

## AI assistance

AI tools were used for coding, debugging and learning, as permitted by the course guidelines.
