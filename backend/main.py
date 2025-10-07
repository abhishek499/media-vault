from fastapi import FastAPI
from routes.file_route import router as file_router
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware
import multiprocessing
from worker.file_watcher_worker import start_monitoring

load_dotenv()  # Load environment variables from .env file

from db import init_db  # <-- Add this import

app = FastAPI()

# Allow all origins (for development). For production, specify allowed origins.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Or specify your frontend URL(s)
    # allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def on_startup():
    await init_db()

@app.on_event("startup")
def on_startup_worker():
    print("FastAPI app starting...")
    watcher_process = multiprocessing.Process(target=start_monitoring, daemon=True)
    watcher_process.start()
    print("File watcher started in background as a separate process.")

@app.get("/")
def read_root():
    return {"Hello": "World"}

app.include_router(file_router, prefix="/file", tags=["items"])