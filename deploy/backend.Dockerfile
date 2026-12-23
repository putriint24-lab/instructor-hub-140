FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 TZ=Asia/Jakarta
WORKDIR /app

COPY deploy/requirements-selfhost.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/server.py backend/seed_data.json backend/users_seed.json ./

EXPOSE 8001
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "2"]
