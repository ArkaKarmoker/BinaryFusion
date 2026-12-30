#!/bin/sh
set -e

echo "[BinaryFusion] Running database migrations..."
python manage.py migrate --noinput

if [ "${ENABLE_DEMO_SEED:-true}" = "true" ] || [ "${ENABLE_DEMO_SEED:-true}" = "True" ] || [ "${ENABLE_DEMO_SEED:-true}" = "1" ]; then
  echo "[BinaryFusion] Seeding idempotent default settings & demo accounts..."
  python manage.py seed_demo_data
else
  echo "[BinaryFusion] Skipping demo data seed (ENABLE_DEMO_SEED=${ENABLE_DEMO_SEED})."
fi

echo "[BinaryFusion] Collecting static files..."
python manage.py collectstatic --noinput

echo "[BinaryFusion] Starting Gunicorn server..."
exec gunicorn config.wsgi:application \
    --bind 0.0.0.0:${PORT:-8000} \
    --workers ${WEB_CONCURRENCY:-2} \
    --threads 4 \
    --timeout 120 \
    --access-logfile -
