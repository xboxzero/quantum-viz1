import asyncio
import json
import os
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from quantum_engine import QuantumWaterEngine

app = FastAPI(title="Quantum Water Visualizer")

FRONTEND_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend")

engine = QuantumWaterEngine(num_qubits=4)


@app.get("/")
async def index():
    return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))


app.mount("/js", StaticFiles(directory=os.path.join(FRONTEND_DIR, "js")), name="js")
app.mount("/css", StaticFiles(directory=os.path.join(FRONTEND_DIR, "css")), name="css")


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    try:
        async def sender():
            while True:
                frame = engine.get_frame(num_particles=250)
                await ws.send_json(frame)
                await asyncio.sleep(1 / 30)

        send_task = asyncio.create_task(sender())

        try:
            while True:
                data = await ws.receive_text()
                msg = json.loads(data)
                if msg.get("type") == "params":
                    engine.update_params(msg["data"])
                elif msg.get("type") == "set_qubits":
                    n = max(2, min(6, int(msg["value"])))
                    engine.num_qubits = n
        except WebSocketDisconnect:
            pass
        finally:
            send_task.cancel()
    except Exception:
        pass


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8420)
