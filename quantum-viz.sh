#!/bin/bash
DIR="$(cd "$(dirname "$0")" && pwd)"
PORT=8420

existing=$(lsof -ti :$PORT 2>/dev/null)
if [ -n "$existing" ]; then
    kill $existing 2>/dev/null
    sleep 1
fi

source "$DIR/.venv/bin/activate"
cd "$DIR/backend"
python app.py &
SERVER_PID=$!

sleep 2

if kill -0 $SERVER_PID 2>/dev/null; then
    xdg-open "http://localhost:$PORT" 2>/dev/null &
    wait $SERVER_PID
else
    echo "Failed to start quantum-viz server"
    exit 1
fi
