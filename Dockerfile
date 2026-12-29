FROM node:24-bookworm-slim AS ui
WORKDIR /code/web
COPY web/package*.json ./
RUN npm ci --no-fund --no-audit
COPY web/ ./
RUN npm run build

FROM python:3.12-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 DEMO_DB=/tmp/siterelay.db OCR_LANG=eng
WORKDIR /code
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr tesseract-ocr-eng tesseract-ocr-hin fonts-dejavu-core libgomp1 \
    && rm -rf /var/lib/apt/lists/* && useradd --create-home --uid 1100 relay
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./backend/
COPY --from=ui /code/web/dist/ ./web/dist/
USER relay
EXPOSE 8000
CMD ["sh", "-c", "exec python -m uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
