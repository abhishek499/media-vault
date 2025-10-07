# worker/file_watcher_worker.py
import time
import os
import logging
import asyncio
from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler, FileCreatedEvent
from controllers.file_controller import transcribe_if_needed, fetch_and_save_parameters_if_needed,fetch_instruments_details # your async function

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='[%(asctime)s] %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler("worker.log"),
        logging.StreamHandler()
    ]
)

# Make sure this path exists and is correct
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEMP_FOLDER = os.path.join(BASE_DIR, "temp")
os.makedirs(TEMP_FOLDER, exist_ok=True)

class FileHandler(FileSystemEventHandler):
    def on_created(self, event):
        if not isinstance(event, FileCreatedEvent) or event.is_directory:
            return

        try:
            file_path = event.src_path
            filename = os.path.basename(file_path)
            logging.info(f"New file detected: {filename}")

            # Small wait in case the file is still being written to disk
            time.sleep(1)

            file_id, _ = os.path.splitext(filename.split('_')[0])

            # ✅ Create a dedicated event loop for this thread (fixes cross-loop error)
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            loop.run_until_complete(transcribe_if_needed(file_path, file_id))
            loop.run_until_complete(fetch_instruments_details(file_id))  # Ensure all tasks are completed
            loop.run_until_complete(fetch_and_save_parameters_if_needed(file_id))

            loop.close()

        except Exception as e:
            logging.exception(f"Error while processing file: {event.src_path}. Error: {str(e)}")

def start_monitoring():
    try:
        observer = Observer()
        observer.schedule(FileHandler(), path=TEMP_FOLDER, recursive=False)
        observer.start()
        logging.info("Started monitoring temp folder for new files...")

        while True:
            time.sleep(1)
    except Exception as e:
        logging.exception(f"File watcher encountered an error: {str(e)}")
    finally:
        observer.stop()
        observer.join()