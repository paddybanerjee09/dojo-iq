"""Stop the loopback worker when its owning Node process closes the pipe."""
import os
import sys
import threading

import uvicorn

if __name__ == "__main__":
    if len(os.getenv("DOJO_WORKER_TOKEN", "")) < 32:
        sys.exit("Use pnpm analysis:dev.")
    # NumPy inspects standard streams during import on Windows. Load before
    # watching the parent pipe, and never hold the standard input lock.
    from service import app
    server = uvicorn.Server(uvicorn.Config(
        app, host="127.0.0.1", port=int(os.environ["DOJO_WORKER_PORT"]),
        access_log=False, log_level="warning", proxy_headers=False))

    def monitor():
        with os.fdopen(os.dup(sys.stdin.fileno()), "rb", buffering=0) as control:
            control.read(1)
        server.should_exit = True

    threading.Thread(target=monitor, daemon=True).start()
    server.run()
